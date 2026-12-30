// Outgoing email goes through a queue (table email_queue) so the host's hourly sending
// limit is never exceeded: sendNewTaskEmail / sendReminderEmail only add a message to
// the queue, and processEmailQueue() sends at most MAIL_HOURLY_LIMIT per rolling hour.
// processEmailQueue runs from the cron jobs (every minute with node-cron, or each time
// /api/cron/publish is called), so whatever is left over goes out in the next hour.
//
// Transport, chosen from .env:
//   SMTP_HOST set     → SMTP via nodemailer (e.g. the cPanel mailbox on your domain)
//   RESEND_API_KEY    → Resend
//   neither           → nothing is sent; messages stay in the queue as "skipped"
const pool = require('../db');

const APP_URL    = process.env.CLIENT_URL || 'http://localhost:5173';
const MAIL_FROM  = process.env.MAIL_FROM || 'Bible Devotional <onboarding@resend.dev>';
// Namecheap shared hosting allows about 200/hour per domain — stay a little under it.
const HOURLY_LIMIT = Math.max(1, Number(process.env.MAIL_HOURLY_LIMIT) || 180);
const MAX_ATTEMPTS = 3;

// ── Transport ───────────────────────────────────────────────
let send = null;
let transportName = 'none';
if (process.env.SMTP_HOST) {
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT) || 465;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  send = msg => transporter.sendMail({ from: MAIL_FROM, ...msg });
  transportName = 'smtp';
} else if (process.env.RESEND_API_KEY) {
  const { Resend } = require('resend');
  const resend = new Resend(process.env.RESEND_API_KEY);
  send = async msg => {
    const { error } = await resend.emails.send({ from: MAIL_FROM, ...msg });
    if (error) throw new Error(error.message || 'Resend error');
  };
  transportName = 'resend';
} else {
  console.warn('No SMTP_HOST or RESEND_API_KEY set — emails are queued but not sent.');
}

// ── Queue table (created on first use, so existing databases need no migration) ──
let tableReady = null;
function ensureTable() {
  tableReady ??= pool.execute(`
    CREATE TABLE IF NOT EXISTS email_queue (
      id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id    INT UNSIGNED NULL,
      task_id    INT UNSIGNED NULL,
      type       VARCHAR(30)  NOT NULL,
      to_email   VARCHAR(255) NOT NULL,
      subject    VARCHAR(255) NOT NULL,
      html       MEDIUMTEXT   NOT NULL,
      status     ENUM('pending','sending','sent','failed','skipped') NOT NULL DEFAULT 'pending',
      attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
      last_error VARCHAR(500) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      sent_at    DATETIME NULL,
      INDEX idx_status (status, id),
      INDEX idx_sent_at (sent_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `).catch(err => { tableReady = null; throw err; });
  return tableReady;
}

async function enqueue({ user, taskId = null, type, subject, html }) {
  await ensureTable();
  await pool.execute(
    'INSERT INTO email_queue (user_id, task_id, type, to_email, subject, html) VALUES (?, ?, ?, ?, ?, ?)',
    [user.id ?? null, taskId, type, user.email, subject, html]
  );
}

// Writes the old per-user log too (only for the types that table knows).
async function logResult(row, status) {
  if (!row.user_id || !['new_task', 'reminder'].includes(row.type)) return;
  try {
    await pool.execute(
      'INSERT INTO email_log (user_id, task_id, type, status) VALUES (?, ?, ?, ?)',
      [row.user_id, row.task_id, row.type, status]
    );
  } catch (err) {
    console.error('email_log insert error:', err.message);
  }
}

/**
 * Sends queued emails without going over HOURLY_LIMIT in any rolling hour.
 * Returns { sent, failed, left }. Safe to call often and from several places.
 */
let running = false;
async function processEmailQueue() {
  // One run at a time in this process (node-cron fires every minute even if the last run is still sending).
  if (running) return { sent: 0, failed: 0, left: null, busy: true };
  running = true;
  try {
    return await drainQueue();
  } finally {
    running = false;
  }
}

async function drainQueue() {
  await ensureTable();
  if (!send) {
    await pool.execute("UPDATE email_queue SET status = 'skipped' WHERE status = 'pending'");
    return { sent: 0, failed: 0, left: 0 };
  }
  // Rows stuck in "sending" (process stopped mid-send) go back to the queue after 10 minutes.
  await pool.execute(
    "UPDATE email_queue SET status = 'pending' WHERE status = 'sending' AND sent_at < NOW() - INTERVAL 10 MINUTE AND attempts < ?",
    [MAX_ATTEMPTS]
  );

  const [[{ recent }]] = await pool.execute(
    "SELECT COUNT(*) AS recent FROM email_queue WHERE sent_at >= NOW() - INTERVAL 1 HOUR"
  );
  const allowance = HOURLY_LIMIT - Number(recent);
  let sent = 0, failed = 0;

  if (allowance > 0) {
    const [rows] = await pool.query(
      `SELECT * FROM email_queue WHERE status = 'pending' ORDER BY id LIMIT ${Math.min(allowance, 500)}`
    );
    for (const row of rows) {
      // Claim the row first so two runs never send the same email.
      const [claim] = await pool.execute(
        "UPDATE email_queue SET status = 'sending', attempts = attempts + 1, sent_at = NOW() WHERE id = ? AND status = 'pending'",
        [row.id]
      );
      if (!claim.affectedRows) continue;
      try {
        await send({ to: row.to_email, subject: row.subject, html: row.html });
        await pool.execute("UPDATE email_queue SET status = 'sent', sent_at = NOW(), last_error = NULL WHERE id = ?", [row.id]);
        await logResult(row, 'sent');
        sent++;
      } catch (err) {
        const giveUp = row.attempts + 1 >= MAX_ATTEMPTS;
        await pool.execute(
          'UPDATE email_queue SET status = ?, last_error = ?, sent_at = ? WHERE id = ?',
          // A failed attempt still counts toward the hourly limit on the mail server.
          [giveUp ? 'failed' : 'pending', String(err.message).slice(0, 500), new Date(), row.id]
        );
        if (giveUp) await logResult(row, 'failed');
        console.error(`Email ${row.id} to ${row.to_email} failed:`, err.message);
        failed++;
      }
    }
  }

  const [[{ left }]] = await pool.execute("SELECT COUNT(*) AS `left` FROM email_queue WHERE status = 'pending'");
  return { sent, failed, left: Number(left) };
}

// ── Messages ────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(isAr, body) {
  return `<div dir="${isAr ? 'rtl' : 'ltr'}" style="font-family:Tahoma,Arial,sans-serif;max-width:560px;margin:auto;color:#2b1a12;line-height:1.7">
  <div style="background:#7B2D3E;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">Bible Devotional</div>
  <div style="border:1px solid #e3d3bf;border-top:0;padding:20px;border-radius:0 0 12px 12px;background:#fffaf3">${body}</div>
  <p dir="ltr" style="text-align:center;font-size:12px;color:#8a7766;margin-top:12px">© FEQ · All Rights Reserved</p>
</div>`;
}
const button = (href, label) =>
  `<p style="margin-top:20px"><a href="${href}" style="background:#7B2D3E;color:#fff;padding:10px 22px;border-radius:10px;text-decoration:none;font-weight:bold">${label}</a></p>`;

async function sendNewTaskEmail(user, task) {
  const isAr = user.language === 'ar';
  const title = esc(isAr && task.title_ar ? task.title_ar : task.title);
  const name = esc(user.username);
  await enqueue({
    user, taskId: task.id, type: 'new_task',
    subject: isAr ? `قراءة جديدة: ${isAr && task.title_ar ? task.title_ar : task.title}` : `New reading: ${task.title}`,
    html: layout(isAr, isAr
      ? `<h2 style="margin-top:0">قراءة جديدة متاحة</h2><p>مرحباً ${name}،</p><p>تم نشر قراءة جديدة: <strong>${title}</strong></p>${button(`${APP_URL}/user/tasks`, 'ابدأ القراءة')}`
      : `<h2 style="margin-top:0">A new reading is available</h2><p>Hello ${name},</p><p>A new reading has been published: <strong>${title}</strong></p>${button(`${APP_URL}/user/tasks`, 'Start reading')}`),
  });
}

async function sendReminderEmail(user, pendingTasks) {
  const isAr = user.language === 'ar';
  const name = esc(user.username);
  const list = pendingTasks.map(t => `<li>${esc(isAr && t.title_ar ? t.title_ar : t.title)}</li>`).join('');
  await enqueue({
    user, type: 'reminder',
    subject: isAr ? 'تذكير: لديك قراءات لم تكملها' : 'Reminder: you have readings to finish',
    html: layout(isAr, isAr
      ? `<h2 style="margin-top:0">تذكير بالقراءات</h2><p>مرحباً ${name}،</p><p>لديك القراءات التالية التي لم تكملها بعد:</p><ul>${list}</ul>${button(`${APP_URL}/user/tasks`, 'أكمل القراءات')}`
      : `<h2 style="margin-top:0">Readings reminder</h2><p>Hello ${name},</p><p>You still have these readings to finish:</p><ul>${list}</ul>${button(`${APP_URL}/user/tasks`, 'Continue reading')}`),
  });
}

// Account emails are time-sensitive, so try to send them right away (still within the
// hourly limit). Whatever can't go now stays queued for the next cron run.
function sendSoon() {
  processEmailQueue().catch(err => console.error('Email queue error:', err.message));
}

/** To every active admin: a new account is waiting for approval. */
async function sendNewUserToAdmins(newUser) {
  const [admins] = await pool.execute("SELECT id, username, email, language FROM users WHERE role = 'admin' AND active = 1");
  const name = esc(newUser.username), email = esc(newUser.email);
  for (const admin of admins) {
    const isAr = admin.language === 'ar';
    await enqueue({
      user: admin, type: 'new_user',
      subject: isAr ? `حساب جديد ينتظر الموافقة: ${newUser.username}` : `New account waiting for approval: ${newUser.username}`,
      html: layout(isAr, isAr
        ? `<h2 style="margin-top:0">حساب جديد ينتظر موافقتك</h2><p>مرحباً ${esc(admin.username)}،</p><p>سجّل مستخدم جديد ويحتاج إلى تفعيل حسابه:</p><ul><li><strong>${name}</strong></li><li dir="ltr" style="text-align:right">${email}</li></ul>${button(`${APP_URL}/admin/users`, 'مراجعة المستخدمين')}`
        : `<h2 style="margin-top:0">A new account needs your approval</h2><p>Hello ${esc(admin.username)},</p><p>A new user has registered and is waiting to be activated:</p><ul><li><strong>${name}</strong></li><li>${email}</li></ul>${button(`${APP_URL}/admin/users`, 'Review users')}`),
    });
  }
  if (admins.length) sendSoon();
}

/** To the user: an admin activated their account, they can log in now. */
async function sendAccountActivated(user) {
  const isAr = user.language === 'ar';
  const name = esc(user.username);
  await enqueue({
    user, type: 'account_activated',
    subject: isAr ? 'تم تفعيل حسابك في Bible Devotional' : 'Your Bible Devotional account is active',
    html: layout(isAr, isAr
      ? `<h2 style="margin-top:0">تم تفعيل حسابك 🎉</h2><p>مرحباً ${name}،</p><p>وافق المسؤول على حسابك، ويمكنك الآن تسجيل الدخول وبدء قراءاتك اليومية.</p>${button(`${APP_URL}/login`, 'تسجيل الدخول')}`
      : `<h2 style="margin-top:0">Your account is active 🎉</h2><p>Hello ${name},</p><p>An admin approved your account. You can log in now and start your daily readings.</p>${button(`${APP_URL}/login`, 'Log in')}`),
  });
  sendSoon();
}

module.exports = {
  sendNewTaskEmail, sendReminderEmail, sendNewUserToAdmins, sendAccountActivated,
  processEmailQueue, enqueue, transportName,
};

const express = require('express');
const multer = require('multer');
const path = require('path');
const pool = require('../db');
const auth = require('../middleware/auth');
const adminOnly = require('../middleware/adminOnly');
const { parseQuestionsFromExcel } = require('../utils/excelParser');

const router = express.Router();

// Excel files are parsed straight from memory — nothing is written to disk.
const upload = multer({ storage: multer.memoryStorage(), fileFilter: (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  cb(null, ext === '.xlsx' || ext === '.xls');
}});

// Compute lock status for a user on a list of tasks
async function attachLockStatus(tasks, userId) {
  if (!userId) return tasks.map(t => ({ ...t, locked: false }));

  const [subs] = await pool.execute(
    'SELECT task_id FROM submissions WHERE user_id = ?', [userId]
  );
  const submittedIds = new Set(subs.map(s => s.task_id));

  return tasks.map((task, idx) => {
    if (!task.requires_previous || idx === 0) return { ...task, locked: false };
    const prevTask = tasks[idx - 1];
    return { ...task, locked: !submittedIds.has(prevTask.id) };
  });
}

// Filter, sort (newest first) and slice one page of tasks.
// Lock status depends on the whole ordered list, so it is computed before this runs.
//   ?page&limit  ?q=keyword  ?status=completed|incomplete  ?from=YYYY-MM-DD  ?to=YYYY-MM-DD
// Dates are compared in UTC, the same way the calendar groups tasks by day.
function paginateTasks(tasks, query) {
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 6, 1), 50);
  const page  = Math.max(parseInt(query.page, 10) || 1, 1);
  const q     = String(query.q || '').trim().toLowerCase();
  const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const from  = isDay(query.from) ? new Date(`${query.from}T00:00:00Z`) : null;
  const to    = isDay(query.to)   ? new Date(`${query.to}T23:59:59.999Z`) : null;
  const when  = t => new Date(t.scheduled_at || t.created_at);

  let list = [...tasks].sort((a, b) => when(b) - when(a));
  if (q) list = list.filter(t =>
    [t.title, t.title_ar, t.description, t.description_ar]
      .some(v => v && v.toLowerCase().includes(q))
  );
  if (query.status === 'completed')  list = list.filter(t => t.submitted);
  if (query.status === 'incomplete') list = list.filter(t => !t.submitted);
  if (from) list = list.filter(t => t.scheduled_at && new Date(t.scheduled_at) >= from);
  if (to)   list = list.filter(t => t.scheduled_at && new Date(t.scheduled_at) <= to);

  return {
    tasks: list.slice((page - 1) * limit, page * limit),
    total: list.length,
    page,
    limit,
    stats: {
      total: tasks.length,
      completed: tasks.filter(t => t.submitted).length,
      next: nextReading(tasks, when),
      week: lastSevenDays(tasks, when),
    },
  };
}

// The newest reading the user can start now (not answered, not locked).
function nextReading(tasks, when) {
  const open = tasks.filter(t => !t.submitted && !t.locked).sort((a, b) => when(b) - when(a))[0];
  if (!open) return null;
  const { id, title, title_ar, description, description_ar, scheduled_at, question_count } = open;
  return { id, title, title_ar, description, description_ar, scheduled_at, question_count };
}

// Readings per day for the last 7 days (UTC days, like the calendar), oldest first.
function lastSevenDays(tasks, when) {
  const dayKey = d => d.toISOString().slice(0, 10);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    days.push({ date: dayKey(d), total: 0, done: 0 });
  }
  const byDate = Object.fromEntries(days.map(d => [d.date, d]));
  tasks.forEach(t => {
    const day = byDate[dayKey(when(t))];
    if (day) { day.total++; if (t.submitted) day.done++; }
  });
  return days;
}

// GET /api/tasks — published tasks with user submission status
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    const query = isAdmin
      ? 'SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.task_id = t.id) as question_count FROM tasks t ORDER BY t.created_at ASC'
      : 'SELECT t.*, (SELECT COUNT(*) FROM questions q WHERE q.task_id = t.id) as question_count FROM tasks t WHERE t.is_published = 1 ORDER BY t.created_at ASC';

    const [tasks] = await pool.execute(query);

    const [subs] = await pool.execute(
      'SELECT task_id FROM submissions WHERE user_id = ?', [userId]
    );
    const submittedIds = new Set(subs.map(s => s.task_id));

    const withStatus = tasks.map(t => ({
      ...t,
      submitted: submittedIds.has(t.id),
    }));

    const withLock = await attachLockStatus(withStatus, userId);
    if (req.query.page === undefined) return res.json(withLock); // back-compat: calendar, admin
    res.json(paginateTasks(withLock, req.query));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/tasks/template — download Excel question template (admin)
router.get('/template', auth, adminOnly, (req, res) => {
  const XLSX = require('xlsx');

  const rows = [
    // Row 1 = topic (skipped by parser). Col A = Arabic, Col B = English (optional)
    ['اكتب موضوع القراءة هنا', ''],
    ['ماذا تعلمت اليوم؟', 'What did you learn today?'],
    ['ما هو أكبر تحدٍّ واجهته؟', 'What was your biggest challenge?'],
    ['ما الذي تشعر بالامتنان له؟', 'What are you grateful for?'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Style header row width
  ws['!cols'] = [{ wch: 40 }, { wch: 40 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Questions');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader('Content-Disposition', 'attachment; filename="questions-template.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// GET /api/tasks/:id/questions-excel — download existing questions as Excel (admin)
router.get('/:id/questions-excel', auth, adminOnly, async (req, res) => {
  const XLSX = require('xlsx');
  try {
    const [taskRows] = await pool.execute('SELECT title, title_ar FROM tasks WHERE id = ?', [req.params.id]);
    if (!taskRows[0]) return res.status(404).json({ message: 'Task not found' });

    const [questions] = await pool.execute(
      'SELECT question_text, question_ar FROM questions WHERE task_id = ? ORDER BY order_index ASC',
      [req.params.id]
    );

    const rows = [
      ['Question (English)', 'Question (Arabic)'],
      ...questions.map(q => [q.question_text || '', q.question_ar || '']),
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 45 }, { wch: 45 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questions');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const safeName = (taskRows[0].title_ar || taskRows[0].title || 'task').replace(/[^a-zA-Z0-9؀-ۿ]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-questions.xlsx"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/tasks/:id — single task with questions
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Task not found' });
    const task = rows[0];

    if (!task.is_published && req.user.role !== 'admin')
      return res.status(403).json({ message: 'Task not available' });

    const [questions] = await pool.execute(
      'SELECT * FROM questions WHERE task_id = ? ORDER BY order_index ASC', [task.id]
    );

    res.json({ ...task, questions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Times arrive as ISO strings (UTC, from the admin form). Turn them into Dates so
// mysql2 writes them in UTC (pool timezone '+00:00'). Returns undefined if invalid.
function parseSchedule(value) {
  if (value === null || value === '') return null;
  const d = new Date(value);
  return isNaN(d) ? undefined : d;
}

// POST /api/tasks — create task (admin)
router.post('/', auth, adminOnly, async (req, res) => {
  const { title, title_ar, description, description_ar, requires_previous = 0, auto_schedule = 0, scheduled_at } = req.body;
  if (!title_ar) return res.status(400).json({ message: 'اسم القراءة (عربي) مطلوب' });
  const schedule = scheduled_at === undefined ? null : parseSchedule(scheduled_at);
  if (schedule === undefined) return res.status(400).json({ message: 'Invalid scheduled_at' });

  try {
    const [result] = await pool.execute(
      `INSERT INTO tasks (title, title_ar, description, description_ar, requires_previous, auto_schedule, scheduled_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title || title_ar, title_ar, description || null, description_ar || null,
       requires_previous ? 1 : 0, auto_schedule ? 1 : 0,
       schedule, req.user.id]
    );
    const [newTask] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
    res.status(201).json(newTask[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/tasks/upload-questions/:taskId — upload Excel (admin)
router.post('/upload-questions/:taskId', auth, adminOnly, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

  try {
    const questions = parseQuestionsFromExcel(req.file.buffer);
    if (!questions.length) return res.status(400).json({ message: 'No questions found in file' });

    await pool.execute('DELETE FROM questions WHERE task_id = ?', [req.params.taskId]);
    for (const q of questions) {
      await pool.execute(
        'INSERT INTO questions (task_id, question_text, question_ar, order_index) VALUES (?, ?, ?, ?)',
        [req.params.taskId, q.question_text, q.question_ar, q.order_index]
      );
    }
    res.json({ message: 'Questions uploaded', count: questions.length, questions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/tasks/save-questions/:taskId — save questions from manual input (admin)
router.post('/save-questions/:taskId', auth, adminOnly, async (req, res) => {
  const { questions } = req.body;
  if (!Array.isArray(questions) || !questions.length)
    return res.status(400).json({ message: 'No questions provided' });

  try {
    await pool.execute('DELETE FROM questions WHERE task_id = ?', [req.params.taskId]);
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      await pool.execute(
        'INSERT INTO questions (task_id, question_text, question_ar, order_index) VALUES (?, ?, ?, ?)',
        [req.params.taskId, q.question_text || '', q.question_ar || '', i]
      );
    }
    res.json({ message: 'Questions saved', count: questions.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/tasks/parse-preview — parse Excel without saving (admin)
router.post('/parse-preview', auth, adminOnly, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  try {
    const questions = parseQuestionsFromExcel(req.file.buffer);
    res.json({ questions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to parse file' });
  }
});

// PATCH /api/tasks/:id — update task (admin)
router.patch('/:id', auth, adminOnly, async (req, res) => {
  const { requires_previous, scheduled_at, auto_schedule, is_published, title, title_ar, description, description_ar } = req.body;

  try {
    const fields = [];
    const values = [];

    if (title !== undefined) { fields.push('title = ?'); values.push(title); }
    if (title_ar !== undefined) { fields.push('title_ar = ?'); values.push(title_ar); }
    if (description !== undefined) { fields.push('description = ?'); values.push(description); }
    if (description_ar !== undefined) { fields.push('description_ar = ?'); values.push(description_ar); }
    if (requires_previous !== undefined) { fields.push('requires_previous = ?'); values.push(requires_previous ? 1 : 0); }
    if (auto_schedule !== undefined) { fields.push('auto_schedule = ?'); values.push(auto_schedule ? 1 : 0); }

    // ── Keep "published" and the publish time consistent ──
    // A published reading's time is never in the future, and an unpublished one is
    // never left with a time that has already passed (the cron job would publish it again).
    if (scheduled_at !== undefined || is_published !== undefined) {
      const [[current]] = await pool.execute('SELECT scheduled_at, is_published, auto_schedule FROM tasks WHERE id = ?', [req.params.id]);
      if (!current) return res.status(404).json({ message: 'Task not found' });

      let schedule = current.scheduled_at;
      if (scheduled_at !== undefined) {
        schedule = parseSchedule(scheduled_at);
        if (schedule === undefined) return res.status(400).json({ message: 'Invalid scheduled_at' });
      }
      let published = is_published !== undefined ? (is_published ? 1 : 0) : current.is_published;
      // Whole seconds: MySQL DATETIME rounds fractions, which could push "now" a moment into the future.
      const now  = new Date(Math.floor(Date.now() / 1000) * 1000);
      const auto = auto_schedule !== undefined ? !!auto_schedule : !!current.auto_schedule;
      // When it goes live: auto-scheduled readings at the start of their day (as the cron job does), others at the exact time.
      const goesLive = d => (auto ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) : d);

      if (is_published !== undefined && published && (!schedule || goesLive(schedule) > now)) {
        schedule = now;            // "Publish now" → it was published now
      } else if (is_published !== undefined && !published && schedule && goesLive(schedule) <= now) {
        schedule = null;           // unpublished with a past time → no time until the admin picks one
      } else if (scheduled_at !== undefined && published && schedule && goesLive(schedule) > now) {
        published = 0;             // moved to a later time → wait and publish then
      }

      fields.push('scheduled_at = ?'); values.push(schedule);
      fields.push('is_published = ?'); values.push(published);
    }

    if (!fields.length) return res.status(400).json({ message: 'No fields to update' });

    values.push(req.params.id);
    await pool.execute(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`, values);
    const [updated] = await pool.execute('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    res.json(updated[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/tasks/:id (admin)
router.delete('/:id', auth, adminOnly, async (req, res) => {
  try {
    await pool.execute('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

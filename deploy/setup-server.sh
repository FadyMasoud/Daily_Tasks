#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# One-time setup of a fresh Ubuntu 24.04 VPS (Hetzner, Hostinger, …) for Daily Tasks.
#
# Installs Node 22, MySQL 8, Nginx, PM2 and a free HTTPS certificate, creates the
# database, builds the app, starts it, and schedules a daily database backup.
#
# Run it as root on the server:
#   curl -fsSL https://raw.githubusercontent.com/FadyMasoud/Daily_Tasks/main/deploy/setup-server.sh -o setup.sh
#   bash setup.sh
#
# Before running: point your domain's DNS "A" record at this server's IP address,
# otherwise the HTTPS certificate step cannot succeed.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_URL="https://github.com/FadyMasoud/Daily_Tasks.git"
APP_USER="feq"
APP_DIR="/var/www/daily-tasks"
DB_NAME="daily_tasks_db"          # schema.sql creates this exact name
DB_USER="daily_tasks"
BACKUP_DIR="/var/backups/daily-tasks"

step() { echo; echo "━━━ $* ━━━"; }
die()  { echo "✖ $*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "Run as root (e.g. 'sudo bash setup.sh')."
grep -q "Ubuntu" /etc/os-release || echo "⚠ Not Ubuntu — this script was written for Ubuntu 24.04."

# ── Questions ────────────────────────────────────────────────────────────────
step "Settings"
read -rp "Domain (e.g. feq-app.com or myname.duckdns.org): " DOMAIN
read -rp "Your email (for the HTTPS certificate notices): " CERT_EMAIL
read -rp "Admin username: " ADMIN_USER
read -rp "Admin email (you will log in with it): " ADMIN_EMAIL
while :; do
  read -rsp "Admin password (8+ characters): " ADMIN_PASS; echo
  [[ ${#ADMIN_PASS} -ge 8 ]] && break
  echo "Too short, try again."
done
[[ -n "$DOMAIN" && -n "$CERT_EMAIL" && -n "$ADMIN_USER" && -n "$ADMIN_EMAIL" ]] || die "All fields are required."

SERVER_IP=$(curl -fsS4 https://api.ipify.org || true)
DOMAIN_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
if [[ -n "$SERVER_IP" && "$DOMAIN_IP" != "$SERVER_IP" ]]; then
  echo "⚠ $DOMAIN points to '${DOMAIN_IP:-nothing}', but this server is $SERVER_IP."
  echo "  HTTPS will fail until the DNS A record points here (it can take a few minutes)."
  read -rp "Continue anyway? [y/N] " ok; [[ $ok == [yY] ]] || exit 1
fi

# ── System ───────────────────────────────────────────────────────────────────
step "1/9 Updating the system"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y curl git ufw nginx mysql-server build-essential unattended-upgrades certbot python3-certbot-nginx
# Cairo time for the 09:00 reminder email. The app itself stores times in UTC.
timedatectl set-timezone Africa/Cairo
dpkg-reconfigure -f noninteractive unattended-upgrades

# A little swap so `npm run build` never runs out of memory on 1–2 GB servers.
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

step "2/9 Firewall (only SSH and web traffic)"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

step "3/9 Node.js 22 and PM2"
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs
npm install -g pm2

# ── Database ─────────────────────────────────────────────────────────────────
step "4/9 MySQL database"
systemctl enable --now mysql
DB_PASS=$(openssl rand -hex 24)
mysql <<SQL
CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL

# ── App ──────────────────────────────────────────────────────────────────────
step "5/9 Downloading the app"
id "$APP_USER" &>/dev/null || adduser --system --group --home "/home/$APP_USER" --shell /bin/bash "$APP_USER"
mkdir -p "/home/$APP_USER" && chown "$APP_USER:$APP_USER" "/home/$APP_USER"
if [[ -d "$APP_DIR/.git" ]]; then
  sudo -u "$APP_USER" git -C "$APP_DIR" pull --ff-only
else
  mkdir -p "$APP_DIR" && chown "$APP_USER:$APP_USER" "$APP_DIR"
  sudo -u "$APP_USER" git clone "$REPO_URL" "$APP_DIR"
fi

step "6/9 Settings file (.env)"
cat > "$APP_DIR/.env" <<ENV
NODE_ENV=production
PORT=5000
CLIENT_URL=https://${DOMAIN}

DB_HOST=localhost
DB_PORT=3306
DB_USER=${DB_USER}
DB_PASS=${DB_PASS}
DB_NAME=${DB_NAME}
DB_SSL=false

JWT_SECRET=$(openssl rand -hex 48)
CRON_SECRET=$(openssl rand -hex 32)

# Email (optional): a mailbox on your domain over SMTP (or RESEND_API_KEY), then: pm2 restart daily-tasks
SMTP_HOST=
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
RESEND_API_KEY=
MAIL_HOURLY_LIMIT=180
MAIL_FROM=Bible Devotional <info@${DOMAIN}>
ENV
chown "$APP_USER:$APP_USER" "$APP_DIR/.env"
chmod 600 "$APP_DIR/.env"

step "7/9 Building the app and loading the database"
cd "$APP_DIR"
sudo -u "$APP_USER" -H npm install
sudo -u "$APP_USER" -H npm run build

TABLES=$(mysql -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${DB_NAME}'")
if [[ "$TABLES" -eq 0 ]]; then
  mysql < schema.sql
fi
sudo -u "$APP_USER" -H node server/scripts/create-admin.js "$ADMIN_USER" "$ADMIN_EMAIL" "$ADMIN_PASS"
# schema.sql seeds a public default admin (admin@example.com / Admin@1234) — never keep it live.
if [[ "$ADMIN_EMAIL" != "admin@example.com" ]]; then
  mysql "$DB_NAME" -e "DELETE FROM users WHERE email = 'admin@example.com'"
fi

sudo -u "$APP_USER" -H pm2 delete daily-tasks &>/dev/null || true
sudo -u "$APP_USER" -H pm2 start server/index.js --name daily-tasks --cwd "$APP_DIR"
sudo -u "$APP_USER" -H pm2 save
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER" >/dev/null

# ── Web server + HTTPS ───────────────────────────────────────────────────────
step "8/9 Nginx and HTTPS"
cat > /etc/nginx/sites-available/daily-tasks <<NGINX
server {
    listen 80;
    server_name ${DOMAIN};
    client_max_body_size 10M;   # post images (the app allows up to 4 MB)

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/daily-tasks /etc/nginx/sites-enabled/daily-tasks
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$CERT_EMAIL" --redirect \
  || echo "⚠ HTTPS failed (is the DNS pointing here yet?). Fix DNS, then run: certbot --nginx -d $DOMAIN"

# ── Backups ──────────────────────────────────────────────────────────────────
step "9/9 Daily database backup (kept 14 days)"
mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
cat > /etc/cron.daily/daily-tasks-backup <<BACKUP
#!/bin/sh
mysqldump --single-transaction ${DB_NAME} | gzip > ${BACKUP_DIR}/${DB_NAME}-\$(date +%F).sql.gz
find ${BACKUP_DIR} -name '*.sql.gz' -mtime +14 -delete
BACKUP
chmod +x /etc/cron.daily/daily-tasks-backup

echo
echo "✔ Done. Open https://${DOMAIN} and log in as ${ADMIN_EMAIL}"
echo "  Logs:    sudo -u ${APP_USER} pm2 logs daily-tasks"
echo "  Update:  bash ${APP_DIR}/deploy/update.sh"

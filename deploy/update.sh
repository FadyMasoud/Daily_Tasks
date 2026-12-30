#!/usr/bin/env bash
# Pull the latest `main` from GitHub, rebuild, and restart the app with no downtime.
# Run as root on the server:  bash /var/www/daily-tasks/deploy/update.sh
set -euo pipefail

APP_USER="feq"
APP_DIR="/var/www/daily-tasks"

[[ $EUID -eq 0 ]] || { echo "Run as root (sudo bash update.sh)"; exit 1; }

cd "$APP_DIR"
echo "━━━ Backing up the database first ━━━"
/etc/cron.daily/daily-tasks-backup

echo "━━━ Downloading the latest version ━━━"
sudo -u "$APP_USER" git pull --ff-only

echo "━━━ Building ━━━"
sudo -u "$APP_USER" -H npm install
sudo -u "$APP_USER" -H npm run build

echo "━━━ Restarting ━━━"
sudo -u "$APP_USER" -H pm2 reload daily-tasks
sudo -u "$APP_USER" -H pm2 save

echo "✔ Updated to: $(git log --oneline -1)"

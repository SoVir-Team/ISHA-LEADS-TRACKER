#!/usr/bin/env bash
# One-time setup for the Leads by Isha API on a server that already hosts other sites.
# Run with sudo from the Hostinger browser terminal:
#   sudo bash bootstrap.sh <api host> [certbot email]
#   e.g. sudo bash bootstrap.sh leads-api.example.com
#
# What it adds (and nothing else):
#   - a new user `isha` (no sudo rights) that owns everything for this app: ~isha/isha-leads
#   - `isha`'s own PM2 with its own startup service (pm2-isha); other users' PM2 is untouched
#   - a logrotate rule for that PM2's logs only (/etc/logrotate.d/isha-leads)
#   - one Nginx site file (isha-leads-api) for <api host>, plus its HTTPS certificate
#   - an SSH key that only GitHub Actions uses to log in as `isha`
# It does not upgrade packages, change the firewall, SSH settings, Node, or other sites.
# Safe to run again. To remove everything: see "Removing" in README.md.
set -euo pipefail

API_HOST="${1:?usage: sudo bash bootstrap.sh <api host> [certbot email]}"
EMAIL="${2:-}"
APP_USER=isha
HOME_DIR=/home/$APP_USER
ROOT=$HOME_DIR/isha-leads
SITE=/etc/nginx/sites-available/isha-leads-api
HERE="$(cd "$(dirname "$0")" && pwd)"

fail() { echo "STOP: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || fail "run with sudo"

echo "== Checking the server (nothing is changed yet)"
command -v node >/dev/null || fail "Node.js is not installed"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || fail "Node.js 20 or newer is needed (found $(node -v))"
command -v pm2 >/dev/null || fail "PM2 is not installed"
command -v nginx >/dev/null || fail "Nginx is not installed"
command -v certbot >/dev/null || fail "certbot is not installed (apt install certbot python3-certbot-nginx)"
for port in 5001 5002; do
  if ss -ltnH "sport = :$port" | grep -q .; then
    # Fine if it's our own API from an earlier run.
    pgrep -u "$APP_USER" -f "isha-leads" >/dev/null 2>&1 || fail "port $port is already used by another app"
  fi
done
if grep -rlsw "server_name.*$API_HOST" /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ | grep -v isha-leads-api | grep -q .; then
  fail "$API_HOST is already used by another Nginx site"
fi
resolved="$(getent ahostsv4 "$API_HOST" | awk 'NR==1{print $1}')"
[ -n "$resolved" ] || fail "$API_HOST does not resolve yet: add a DNS A record pointing at this server first"
echo "$API_HOST resolves to $resolved"

echo "== User $APP_USER"
if ! id "$APP_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "Leads by Isha API" "$APP_USER"
fi
install -d -m 700 -o "$APP_USER" -g "$APP_USER" "$ROOT" "$ROOT/releases" "$ROOT/shared" "$HOME_DIR/.ssh"

echo "== PM2 for $APP_USER (starts the API after a reboot)"
env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "$HOME_DIR" >/dev/null
sudo -u "$APP_USER" -H pm2 save --force >/dev/null

echo "== Log rotation for $APP_USER's PM2 logs (Ubuntu's logrotate, nothing to install)"
cat > /etc/logrotate.d/isha-leads <<EOF
$HOME_DIR/.pm2/logs/*.log {
    su $APP_USER $APP_USER
    size 10M
    rotate 3
    compress
    missingok
    notifempty
    copytruncate
}
EOF

echo "== Nginx site for $API_HOST"
if [ ! -f "$SITE" ]; then
  sed "s/__API_HOST__/$API_HOST/g" "$HERE/nginx-site.conf" > "$SITE"
  ln -sfn "$SITE" /etc/nginx/sites-enabled/isha-leads-api
  if ! nginx -t; then
    rm -f /etc/nginx/sites-enabled/isha-leads-api "$SITE"
    fail "Nginx rejected the new site; it was removed again and nothing else changed"
  fi
  systemctl reload nginx
else
  echo "Site already exists, left as it is"
fi

# Retried on every run until the site has a certificate.
if ! grep -q ssl_certificate "$SITE"; then
  echo "== HTTPS certificate"
  if [ -n "$EMAIL" ]; then
    certbot --nginx -d "$API_HOST" --non-interactive --agree-tos -m "$EMAIL" --redirect
  else
    certbot --nginx -d "$API_HOST" --non-interactive --agree-tos --redirect
  fi
fi

# Last, so the key is always printed: it is shown once and not kept on the server.
echo "== GitHub Actions login key"
NEW_KEY=""
if ! grep -qs "github-actions-isha-leads" "$HOME_DIR/.ssh/authorized_keys"; then
  tmp="$(mktemp -d)"
  ssh-keygen -q -t ed25519 -N "" -C "github-actions-isha-leads" -f "$tmp/key"
  echo "no-port-forwarding,no-agent-forwarding,no-X11-forwarding $(cat "$tmp/key.pub")" >> "$HOME_DIR/.ssh/authorized_keys"
  NEW_KEY="$(cat "$tmp/key")"
  rm -rf "$tmp"
fi
chown "$APP_USER:$APP_USER" "$HOME_DIR/.ssh/authorized_keys"
chmod 600 "$HOME_DIR/.ssh/authorized_keys"

echo
echo "================ Done. Add these to GitHub ================"
echo "Settings > Environments > production > Variables:"
echo "  API_HOST = $API_HOST"
echo "Settings > Environments > production > Secrets:"
echo "  SSH_KNOWN_HOSTS ="
ssh-keyscan -t ed25519 "$API_HOST" 2>/dev/null
if [ -n "$NEW_KEY" ]; then
  echo "  SSH_PRIVATE_KEY = (everything between the lines, including BEGIN/END)"
  echo "-----8<-----"
  echo "$NEW_KEY"
  echo "-----8<-----"
  echo "This key is not saved on the server. If you lose it, delete the github-actions-isha-leads"
  echo "line from $HOME_DIR/.ssh/authorized_keys and run this script again."
fi

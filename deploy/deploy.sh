#!/usr/bin/env bash
# Switches the live API to a release that GitHub Actions has unpacked in releases/<tag>.
# Runs on the VPS as the `isha` user (no sudo needed):  bash deploy.sh <tag>
# - restarts the two API copies one at a time, waiting for each to be healthy (no downtime)
# - if the new version doesn't come up, switches back to the previous one and fails
# - keeps the last 3 releases so you can roll back
# Only touches ~/isha-leads and this user's own PM2.
set -euo pipefail

TAG="${1:?usage: deploy.sh <tag>}"
ROOT="$HOME/isha-leads"
NEW="$ROOT/releases/$TAG"
[ -d "$NEW" ] || { echo "Release $TAG not found in $ROOT/releases"; exit 1; }

healthy() {
  for _ in $(seq 1 30); do
    curl -fsS "http://127.0.0.1:$1/api/health" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

switch_to() {
  local release="$1"
  for n in 1 2; do
    # Stop this copy (it finishes open requests first) and start it from the new release folder.
    # Nginx sends requests to the other copy meanwhile. (A PM2 "reload" could keep the old folder.)
    pm2 delete "isha-leads-api-$n" >/dev/null 2>&1 || true
    pm2 start "$release/deploy/ecosystem.config.cjs" --only "isha-leads-api-$n"
    if ! healthy $((5000 + n)); then
      echo "isha-leads-api-$n did not become healthy"
      return 1
    fi
  done
}

PREV="$(readlink -f "$ROOT/current" 2>/dev/null || true)"

if switch_to "$NEW"; then
  ln -sfn "$NEW" "$ROOT/current"
  touch "$NEW" # a rollback target counts as newest, so cleanup never removes it
  pm2 save
  # Keep the 3 newest releases (the live one and two to roll back to).
  ls -1dt "$ROOT"/releases/*/ | tail -n +4 | xargs -r rm -rf
  echo "Live: $TAG"
else
  if [ -n "$PREV" ] && [ "$PREV" != "$NEW" ]; then
    echo "Rolling back to $(basename "$PREV")"
    switch_to "$PREV" || true
    pm2 save
  fi
  exit 1
fi

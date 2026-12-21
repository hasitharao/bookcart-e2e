#!/usr/bin/env bash
# Stops the app. Add --all to also delete the SQL Server container (and with it every test user and order).
set -uo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"

if [ -f "$APP_PID_FILE" ]; then
  kill "$(cat "$APP_PID_FILE")" 2>/dev/null && echo "✔ App stopped" || echo "App was not running"
  rm -f "$APP_PID_FILE"
fi
if [ "${1:-}" = "--all" ]; then
  docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 && echo "✔ Database container removed" || echo "No database container to remove"
fi

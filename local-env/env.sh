#!/usr/bin/env bash
# Shared settings for the local BookCart test environment. Sourced by the other scripts.
# Every value can be overridden from the shell, e.g.  APP_PORT=5080 npm run env:up

LOCAL_ENV_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

DB_CONTAINER="${DB_CONTAINER:-bookcart-sql}"
SA_PASSWORD="${SA_PASSWORD:-Bookcart#2026Pwd}"   # throw-away local password, never use a real one here
DB_NAME="${DB_NAME:-BookStore}"
DB_CONNECTION="Server=localhost,1433;Database=${DB_NAME};User Id=sa;Password=${SA_PASSWORD};TrustServerCertificate=True"

APP_PORT="${APP_PORT:-5073}"
APP_URL="http://localhost:${APP_PORT}"

# Where the BookCart source lives. Point BOOKCART_DIR at an existing clone (e.g. ~/BookCart) to reuse it.
BOOKCART_REPO="${BOOKCART_REPO:-https://github.com/AnkitSharma-007/BookCart.git}"
BOOKCART_DIR="${BOOKCART_DIR:-$LOCAL_ENV_DIR/.bookcart}"

APP_LOG="$LOCAL_ENV_DIR/app.log"
APP_PID_FILE="$LOCAL_ENV_DIR/app.pid"

ensure_source() {
  if [ ! -d "$BOOKCART_DIR/BookCart" ]; then
    echo "▶ Cloning BookCart into $BOOKCART_DIR"
    git clone --depth 1 "$BOOKCART_REPO" "$BOOKCART_DIR"
  fi
}

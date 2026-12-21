#!/usr/bin/env bash
# Builds BookCart (Angular front end + ASP.NET Core API) and serves both from ONE url: $APP_URL.
# Usage:  app-up.sh              run in the foreground (Ctrl+C stops it)
#         app-up.sh --background run in the background and wait until it answers (used by CI)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"

command -v dotnet >/dev/null || { echo "The .NET SDK is not installed (brew install --cask dotnet-sdk)."; exit 1; }
command -v node >/dev/null   || { echo "Node.js is not installed (brew install node)."; exit 1; }

ensure_source
APP_DIR="$BOOKCART_DIR/BookCart"
CLIENT_DIR="$APP_DIR/ClientApp"
WWWROOT="$APP_DIR/wwwroot"

if [ ! -f "$WWWROOT/index.html" ]; then
  echo "▶ Building the Angular front end (1-3 minutes the first time)"
  # --legacy-peer-deps: upstream pins NgRx 19 next to Angular 20, which a plain `npm ci` refuses to install.
  (cd "$CLIENT_DIR" && npm ci --legacy-peer-deps --no-audit --no-fund && npx ng build --configuration production)
  # Serve the built files from the API's own wwwroot, so the UI and /api share one origin (no proxy, no HTTPS certificate).
  cp -R "$CLIENT_DIR/dist/browser/." "$WWWROOT/"
fi

# Patch known upstream defects in our own copy of the source (idempotent; see local-env/apply-fixes.sh).
bash "$LOCAL_ENV_DIR/apply-fixes.sh"

echo "▶ Building the API"
# Name the .csproj explicitly: the project folder also contains a BookCart.sln whose relative paths are wrong,
# and recent SDKs prefer a solution file over a project file.
dotnet build "$APP_DIR/BookCart.csproj" -c Release --nologo -v minimal
DLL="$(ls "$APP_DIR"/bin/Release/net*/BookCart.dll | head -n 1)"

export ASPNETCORE_ENVIRONMENT=Development
export ASPNETCORE_URLS="$APP_URL"
export ConnectionStrings__DefaultConnection="$DB_CONNECTION"
# The project targets .NET 9. If only a newer runtime is installed, let it run there.
export DOTNET_ROLL_FORWARD="${DOTNET_ROLL_FORWARD:-Major}"

cd "$APP_DIR"
if [ "${1:-}" = "--background" ]; then
  nohup dotnet "$DLL" > "$APP_LOG" 2>&1 &
  echo $! > "$APP_PID_FILE"
  echo "▶ Waiting for $APP_URL/api/Book to answer"
  for attempt in $(seq 1 60); do
    if curl -fsS "$APP_URL/api/Book" >/dev/null 2>&1; then
      echo "✔ BookCart is up at $APP_URL"
      exit 0
    fi
    sleep 2
  done
  echo "The app did not answer in time. Last log lines:"
  tail -n 40 "$APP_LOG"
  exit 1
fi

echo "✔ Starting BookCart at $APP_URL  (Ctrl+C to stop)"
exec dotnet "$DLL"

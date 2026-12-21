#!/usr/bin/env bash
# Starts SQL Server in Docker, creates the BookStore database, loads the schema and sample books.
# Safe to run repeatedly: every step checks whether it is already done.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"

command -v docker >/dev/null || { echo "Docker is not installed or not on PATH."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running. Start Docker Desktop and try again."; exit 1; }

if ! docker ps -a --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
  echo "▶ Creating SQL Server container '$DB_CONTAINER' (the first run downloads about 1.5 GB)"
  # --platform: the image is Intel-only; on Apple silicon Docker runs it through Rosetta.
  docker run --platform linux/amd64 -e ACCEPT_EULA=Y -e "MSSQL_SA_PASSWORD=$SA_PASSWORD" \
    -p 1433:1433 --name "$DB_CONTAINER" -d mcr.microsoft.com/mssql/server:2022-latest >/dev/null
elif [ "$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER")" != "true" ]; then
  echo "▶ Starting existing container '$DB_CONTAINER'"
  docker start "$DB_CONTAINER" >/dev/null
fi

# Run sqlcmd INSIDE the container: identical on a Mac and in CI, nothing to install on the host.
SQLCMD="$(docker exec "$DB_CONTAINER" sh -c 'for p in /opt/mssql-tools18/bin/sqlcmd /opt/mssql-tools/bin/sqlcmd; do [ -x "$p" ] && echo "$p" && break; done' || true)"
[ -n "$SQLCMD" ] || { echo "Could not find sqlcmd inside the SQL Server image."; exit 1; }
sql() { docker exec "$DB_CONTAINER" "$SQLCMD" -S localhost -U sa -P "$SA_PASSWORD" -C -b -h -1 -W "$@"; }

run_file() { # run_file <file on this machine> <database>
  docker cp "$1" "$DB_CONTAINER:/tmp/$(basename "$1")"
  sql -d "$2" -i "/tmp/$(basename "$1")" >/dev/null
}

echo "▶ Waiting for SQL Server to accept connections"
for attempt in $(seq 1 60); do
  if sql -Q "SELECT 1" >/dev/null 2>&1; then break; fi
  if [ "$attempt" -eq 60 ]; then
    echo "SQL Server did not become ready. Last log lines:"
    docker logs --tail 20 "$DB_CONTAINER"
    exit 1
  fi
  sleep 2
done

echo "▶ Ensuring database '$DB_NAME' exists"
sql -Q "IF DB_ID('$DB_NAME') IS NULL CREATE DATABASE [$DB_NAME]" >/dev/null

has_schema="$(sql -d "$DB_NAME" -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM sys.tables WHERE name = 'Book'" | tr -d '[:space:]')"
if [ "$has_schema" = "0" ]; then
  ensure_source
  echo "▶ Creating the BookCart tables"
  # The upstream script starts with a PowerShell line (Scaffold-DbContext) meant for Visual Studio. SQL Server rejects it.
  schema_dir="$(mktemp -d)"
  grep -v '^Scaffold-DbContext' "$BOOKCART_DIR/DBScript/BookDB.txt" > "$schema_dir/schema.sql"
  run_file "$schema_dir/schema.sql" "$DB_NAME"
fi

echo "▶ Seeding sample books (skipped when the catalogue is not empty)"
run_file "$LOCAL_ENV_DIR/seed-books.sql" "$DB_NAME"

books="$(sql -d "$DB_NAME" -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM Book" | tr -d '[:space:]')"
echo "✔ Database '$DB_NAME' is ready on localhost:1433 with $books books"

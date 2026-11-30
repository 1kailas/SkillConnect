#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

MODE="production"
REBUILD=0
for arg in "$@"; do
  case "$arg" in
    dev) MODE="dev" ;;
    --rebuild) REBUILD=1 ;;
    -h|--help)
      echo "Usage: ./start.sh [dev] [--rebuild]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      echo "Usage: ./start.sh [dev] [--rebuild]" >&2
      exit 2
      ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required (version 22.13 or newer)." >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required." >&2
  exit 1
fi
if ! node -e 'const [a,b,c]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&(b>13||(b===13&&c>=0)))?0:1)' 2>/dev/null; then
  echo "Node.js 22.13 or newer is required for node:sqlite. Current: $(node -v 2>/dev/null || echo unknown)" >&2
  exit 1
fi

install_missing() {
  local dir="$1"
  if [ ! -d "$dir/node_modules" ]; then
    echo "Installing dependencies in $dir..."
    (cd "$dir" && npm ci || npm install)
  fi
}
install_missing backend
install_missing frontend

if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  SECRET="$(openssl rand -hex 32 2>/dev/null || node -e 'console.log(require("node:crypto").randomBytes(32).toString("hex"))')"
  node -e 'const fs=require("node:fs");const p="backend/.env";const secret=process.argv[1];const s=fs.readFileSync(p,"utf8").replace(/^JWT_SECRET=.*$/m,`JWT_SECRET=${secret}`);fs.writeFileSync(p,s)' "$SECRET"
  echo "Created backend/.env with a random JWT_SECRET."
fi

mkdir -p logs .run

pid_is_live() {
  local file="$1"
  [ -f "$file" ] || return 1
  local pid
  pid="$(cat "$file" 2>/dev/null || true)"
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

port_in_use() {
  local port="$1"
  ss -ltn 2>/dev/null | awk '{print $4}' | grep -Eq "(^|:)${port}$"
}

if pid_is_live .run/backend.pid || pid_is_live .run/frontend.pid; then
  echo "SkillConnect appears to be running already. Use ./stop.sh first." >&2
  exit 1
fi
rm -f .run/backend.pid .run/frontend.pid

FRONTEND_PORT=4173
if [ "$MODE" = "dev" ]; then
  FRONTEND_PORT=5173
fi

if port_in_use 5000; then
  echo "Cannot start: port 5000 is already in use. Stop the existing process first." >&2
  exit 1
fi
if port_in_use "$FRONTEND_PORT"; then
  echo "Cannot start: port $FRONTEND_PORT is already in use. Stop the existing process first." >&2
  exit 1
fi

if [ "$MODE" = "production" ]; then
  NEED_BUILD=0
  if [ "$REBUILD" = 1 ] || [ ! -f frontend/dist/index.html ]; then
    NEED_BUILD=1
  elif find frontend/src -type f -newer frontend/dist/index.html -print -quit | grep -q .; then
    NEED_BUILD=1
  fi
  if [ "$NEED_BUILD" = 1 ]; then
    echo "Building frontend..."
    (cd frontend && env VITE_API_URL= VITE_SOCKET_URL= npm run build)
  else
    echo "Frontend build is up to date; use ./start.sh --rebuild to force a rebuild."
  fi
fi

read_env_value() {
  local key="$1"
  if [ -f backend/.env ]; then
    sed -n "s/^${key}=//p" backend/.env | tail -1 | tr -d '\r' | sed 's/^"//;s/"$//'
  fi
}

runtime_frontend_url="${FRONTEND_URL:-$(read_env_value FRONTEND_URL)}"
needed_origin="http://localhost:${FRONTEND_PORT}"
case ",${runtime_frontend_url}," in
  *",${needed_origin},"*) ;;
  *)
    if [ -n "$runtime_frontend_url" ]; then
      runtime_frontend_url="${runtime_frontend_url},${needed_origin}"
    else
      runtime_frontend_url="$needed_origin"
    fi
    ;;
esac

echo "Starting backend on http://localhost:5000..."
if [ "$MODE" = "production" ]; then
  (
    cd backend
    nohup setsid env NODE_ENV=production FRONTEND_URL="$runtime_frontend_url" node server.js >> "$ROOT/logs/backend.log" 2>&1 &
    echo $! > "$ROOT/.run/backend.pid"
  )
else
  (
    cd backend
    nohup setsid env NODE_ENV=development FRONTEND_URL="$runtime_frontend_url" npm run dev >> "$ROOT/logs/backend.log" 2>&1 &
    echo $! > "$ROOT/.run/backend.pid"
  )
fi

wait_for_url() {
  local name="$1" url="$2" logfile="$3" pidfile="$4"
  local pid
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  for _ in $(seq 1 60); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      return 0
    fi
    if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
      break
    fi
    sleep 0.5
  done
  echo "$name failed to start. Last log lines:" >&2
  tail -30 "$logfile" >&2 2>/dev/null || true
  "$ROOT/stop.sh" >/dev/null 2>&1 || true
  return 1
}

wait_for_url "Backend" "http://localhost:5000/health" "logs/backend.log" ".run/backend.pid"

echo "Starting frontend on http://localhost:${FRONTEND_PORT}..."
if [ "$MODE" = "production" ]; then
  (
    cd frontend
    nohup setsid npm run preview -- --host "${FRONTEND_HOST:-127.0.0.1}" >> "$ROOT/logs/frontend.log" 2>&1 &
    echo $! > "$ROOT/.run/frontend.pid"
  )
else
  (
    cd frontend
    nohup setsid npm run dev -- --host "${FRONTEND_HOST:-127.0.0.1}" >> "$ROOT/logs/frontend.log" 2>&1 &
    echo $! > "$ROOT/.run/frontend.pid"
  )
fi
wait_for_url "Frontend" "http://localhost:${FRONTEND_PORT}/" "logs/frontend.log" ".run/frontend.pid"

cat <<EOF2

SkillConnect is running in $MODE mode.
App:          http://localhost:${FRONTEND_PORT}
API health:   http://localhost:${FRONTEND_PORT}/api/health
Backend:      http://localhost:5000/health
Stop:         ./stop.sh
Logs:         ./logs/backend.log and ./logs/frontend.log

First run? If the database has no users/admin, create an administrator with:
  cd backend && npm run create-admin -- --email admin@example.com --name "Platform Admin"
The script prompts for a hidden password, or you can set ADMIN_PASSWORD first.

For demo data only (this clears existing marketplace data), run:
  cd backend && NODE_ENV=development node seed.js
EOF2

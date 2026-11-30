#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

STOPPED=0
PIDS_TO_WAIT=()

in_repo() {
  local pid="$1" cwd
  cwd="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)"
  case "$cwd" in
    "$ROOT"|"$ROOT"/*) return 0 ;;
  esac
  return 1
}

kill_children() {
  local pid="$1" child
  for child in $(pgrep -P "$pid" 2>/dev/null || true); do
    kill_children "$child"
  done
  kill -TERM "$pid" 2>/dev/null || true
}

queue_pid() {
  local pid="$1" pgid
  [ -n "$pid" ] || return 0
  kill -0 "$pid" 2>/dev/null || return 0
  in_repo "$pid" || return 0
  pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ' || true)"
  if [ "$pgid" = "$pid" ]; then
    kill -TERM -- "-$pid" 2>/dev/null || true
  else
    kill_children "$pid"
  fi
  PIDS_TO_WAIT+=("$pid")
  STOPPED=1
}

stop_pidfile() {
  local file="$1" pid
  [ -f "$file" ] || return 0
  pid="$(cat "$file" 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    if in_repo "$pid"; then
      queue_pid "$pid"
    else
      echo "Ignoring stale or unrelated pid file $file" >&2
    fi
  fi
  rm -f "$file"
}

stop_pidfile .run/backend.pid
stop_pidfile .run/frontend.pid

scan_port() {
  local port="$1" line pid cmd cwd
  while IFS= read -r line; do
    pid="$(printf '%s' "$line" | sed -n 's/.*pid=\([0-9][0-9]*\).*/\1/p' | head -1)"
    [ -n "$pid" ] || continue
    cmd="$(tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null || true)"
    cwd="$(readlink "/proc/$pid/cwd" 2>/dev/null || true)"
    case "$cmd" in *node*|*npm*|*vite*) ;; *) continue ;; esac
    case "$cwd" in "$ROOT"|"$ROOT"/*) queue_pid "$pid" ;; esac
  done < <(ss -ltnp 2>/dev/null | grep -E "(^|:)${port}[[:space:]]" || true)
}

scan_port 5000
scan_port 4173
scan_port 5173

if [ "${#PIDS_TO_WAIT[@]}" -gt 0 ]; then
  for _ in $(seq 1 20); do
    ALIVE=0
    for pid in "${PIDS_TO_WAIT[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then ALIVE=1; fi
    done
    [ "$ALIVE" = 0 ] && break
    sleep 0.5
  done
  for pid in "${PIDS_TO_WAIT[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ' || true)"
      if [ "$pgid" = "$pid" ]; then
        kill -KILL -- "-$pid" 2>/dev/null || true
      else
        kill -KILL "$pid" 2>/dev/null || true
      fi
    fi
  done
fi

rm -f .run/backend.pid .run/frontend.pid

if [ "$STOPPED" = 1 ]; then
  echo "SkillConnect stopped."
else
  echo "SkillConnect is not running."
fi

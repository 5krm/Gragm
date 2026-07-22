#!/bin/bash
# Watchdog for the downloader socket.io service.
#
# Usage:
#   ./watchdog.sh            # one-shot check (exit 0 if running, restart if down)
#   ./watchdog.sh --loop     # continuous loop: check every 30s, restart if down
#   ./watchdog.sh --loop 60  # continuous loop: check every 60s
#
# Logs to /home/z/my-project/mini-services/downloader/watchdog.log
#
# Designed to be cron-friendly: add a crontab entry like
#   */5 * * * * /home/z/my-project/mini-services/downloader/watchdog.sh
# to ensure the service is restarted within 5 minutes of crashing.

set -u
SCRIPT_DIR="/home/z/my-project/mini-services/downloader"
WATCHDOG_LOG="$SCRIPT_DIR/watchdog.log"
DOWNLOADER_LOG="$SCRIPT_DIR/downloader.log"
PORT=3003

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> "$WATCHDOG_LOG"
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

is_running() {
  # Check both the process AND that the port responds to a polling request.
  local pid
  pid=$(pgrep -f "bun.*index.ts" 2>/dev/null | head -1)
  if [ -z "$pid" ]; then
    return 1
  fi
  # Verify the port is actually listening
  if ! ss -tlnp 2>/dev/null | grep -q ":$PORT"; then
    return 2  # process exists but port not listening
  fi
  # Final sanity check: HTTP polling request returns 200
  local code
  code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 "http://localhost:$PORT/?EIO=4&transport=polling" 2>/dev/null || echo "000")
  if [ "$code" != "200" ]; then
    return 3  # port open but service not responding
  fi
  return 0
}

restart() {
  log "WATCHDOG: Restarting downloader service…"
  # Kill any zombie processes
  pkill -9 -f "bun.*index.ts" 2>/dev/null || true
  sleep 1
  # Start fresh
  bash "$SCRIPT_DIR/start.sh" >> "$WATCHDOG_LOG" 2>&1
  sleep 3
  if is_running; then
    log "WATCHDOG: Service restarted successfully (pid=$(pgrep -f 'bun.*index.ts' | head -1))"
  else
    log "WATCHDOG: Service FAILED to restart — see $DOWNLOADER_LOG"
    tail -20 "$DOWNLOADER_LOG" >> "$WATCHDOG_LOG" 2>/dev/null || true
  fi
}

check_once() {
  if is_running; then
    log "WATCHDOG: OK (service healthy)"
    return 0
  else
    log "WATCHDOG: Service is DOWN — restarting"
    restart
    return 1
  fi
}

# Parse args
MODE="${1:-once}"
INTERVAL="${2:-30}"

case "$MODE" in
  --loop)
    log "WATCHDOG: Starting continuous loop (interval=${INTERVAL}s, pid=$$)"
    while true; do
      check_once
      sleep "$INTERVAL"
    done
    ;;
  --once|once|"")
    check_once
    ;;
  --status|status)
    if is_running; then
      echo "downloader: RUNNING (pid=$(pgrep -f 'bun.*index.ts' | head -1), port=$PORT)"
      exit 0
    else
      echo "downloader: DOWN"
      exit 1
    fi
    ;;
  *)
    echo "Usage: $0 [--loop [interval_seconds] | --once | --status]"
    exit 2
    ;;
esac

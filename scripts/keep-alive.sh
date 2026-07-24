#!/usr/bin/env bash
#
# keep-alive.sh — MangaGrabber production-server watchdog
#
# The public site is served by the Next.js STANDALONE production server on
# port 3000 (proxied by Caddy :81 → :3000). The dev server (Turbopack) uses
# ~1.7 GB RSS and gets OOM-killed on this 3.9 GB / no-swap machine, so we
# serve the published site with the pre-built standalone server (~135 MB RSS).
#
# This watchdog health-checks port 3000 every 15 s via curl and restarts the
# standalone server if it stops responding. Self-heals within ~25 s.
#
# Run in the background:
#   setsid bash -c 'cd /home/z/my-project && exec bash scripts/keep-alive.sh' \
#     > /tmp/keep-alive.log 2>&1 < /dev/null & disown

set -u
cd /home/z/my-project

LOG=/tmp/keep-alive.log
PORT=3000
SETTLE_SECS=20
CHECK_SECS=15
STARTUP_GRACE=8   # ignore health failures in the first N seconds after a restart

echo "[$(date '+%F %T')] keep-alive watchdog started (standalone server, port $PORT)" >> "$LOG"

last_restart=0

while true; do
  now=$(date +%s)

  # Health check: actually curl the server (more reliable than ss, which can
  # race with process startup). A 2xx/3xx/4xx response means the server is
  # alive and answering HTTP; a connection failure means it's down.
  http_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 4 "http://127.0.0.1:${PORT}/" 2>/dev/null || echo "000")

  if [ "$http_code" = "000" ]; then
    # Server is down (or starting up). Skip if we're still in the startup
    # grace window after a restart, to avoid restart loops.
    since_restart=$((now - last_restart))
    if [ "$last_restart" -gt 0 ] && [ "$since_restart" -lt "$STARTUP_GRACE" ]; then
      sleep "$CHECK_SECS"
      continue
    fi

    echo "[$(date '+%F %T')] health check FAILED (http=$http_code) — restarting standalone server" >> "$LOG"

    # Clear any stale dev lock just in case.
    rm -f .next/dev-server.json 2>/dev/null

    # Start the standalone production server. It reads .env from its cwd for
    # DATABASE_URL, binds 0.0.0.0:3000, and uses ~135 MB RSS.
    setsid bash -c \
      'cd /home/z/my-project && NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 exec bun .next/standalone/server.js' \
      > /tmp/standalone-prod.log 2>&1 < /dev/null &
    disown
    last_restart=$now
    echo "[$(date '+%F %T')] standalone restart issued" >> "$LOG"

    sleep "$SETTLE_SECS"
    verify=$(curl -s -o /dev/null -w "%{http_code}" --max-time 4 "http://127.0.0.1:${PORT}/" 2>/dev/null || echo "000")
    if [ "$verify" != "000" ]; then
      echo "[$(date '+%F %T')] standalone server is back UP (http=$verify)" >> "$LOG"
    else
      echo "[$(date '+%F %T')] standalone server still down after ${SETTLE_SECS}s — will retry" >> "$LOG"
    fi
  fi
  sleep "$CHECK_SECS"
done

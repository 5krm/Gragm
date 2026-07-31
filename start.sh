#!/bin/bash
# Daemon wrapper for the Next.js dev server
cd /home/z/my-project

# Kill any existing instances
pkill -9 -f "bun.*dev" 2>/dev/null
pkill -9 -f "next-server" 2>/dev/null
sleep 1

# Double-fork to fully detach from parent shell
nohup setsid bash -c '
  cd /home/z/my-project
  exec /usr/local/bin/bun run dev
' > /home/z/my-project/dev.log 2>&1 < /dev/null &

# Wait and report
sleep 6
PID=$(pgrep -f "next-server" | head -1)
if [ -n "$PID" ]; then
  echo "Next.js dev server started, pid=$PID"
  ss -tlnp 2>/dev/null | grep ":3000" || echo "(port 3000 not yet listening)"
else
  echo "Next.js dev server failed to start"
  tail -10 /home/z/my-project/dev.log
fi

# Also start the downloader if it's down
if ! ss -tlnp 2>/dev/null | grep -q ":3003"; then
  bash /home/z/my-project/mini-services/downloader/start.sh
fi

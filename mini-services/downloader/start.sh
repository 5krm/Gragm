#!/bin/bash
# Daemon wrapper for the downloader service — double-forks to fully detach
# from the parent shell so the service survives the bash session ending.
cd /home/z/my-project/mini-services/downloader

# Kill any existing instance
pkill -9 -f "bun.*index.ts" 2>/dev/null
sleep 1

# Double-fork: parent exits, child reparents to init, grandchild runs bun
nohup setsid bash -c '
  cd /home/z/my-project/mini-services/downloader
  exec /usr/local/bin/bun index.ts
' > /home/z/my-project/mini-services/downloader/downloader.log 2>&1 < /dev/null &

# Wait a moment and report
sleep 3
PID=$(pgrep -f "bun.*index.ts" | head -1)
if [ -n "$PID" ]; then
  echo "downloader started, pid=$PID"
  ss -tlnp 2>/dev/null | grep ":3003" || echo "(port 3003 not yet listening)"
else
  echo "downloader failed to start"
  tail -10 /home/z/my-project/mini-services/downloader/downloader.log
fi

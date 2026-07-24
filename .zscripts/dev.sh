#!/bin/bash

set -euo pipefail

# 获取脚本所在目录（.zscripts）
# 使用 $0 获取脚本路径（与 build.sh 保持一致）
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

log_step_start() {
        local step_name="$1"
        echo "=========================================="
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting: $step_name"
        echo "=========================================="
        export STEP_START_TIME
        STEP_START_TIME=$(date +%s)
}

log_step_end() {
        local step_name="${1:-Unknown step}"
        local end_time
        end_time=$(date +%s)
        local duration=$((end_time - STEP_START_TIME))
        echo "=========================================="
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Completed: $step_name"
        echo "[LOG] Step: $step_name | Duration: ${duration}s"
        echo "=========================================="
        echo ""
}

start_mini_services() {
        local mini_services_dir="$PROJECT_DIR/mini-services"
        local started_count=0

        log_step_start "Starting mini-services"
        if [ ! -d "$mini_services_dir" ]; then
                echo "Mini-services directory not found, skipping..."
                log_step_end "Starting mini-services"
                return 0
        fi

        echo "Found mini-services directory, scanning for sub-services..."

        for service_dir in "$mini_services_dir"/*; do
                if [ ! -d "$service_dir" ]; then
                        continue
                fi

                local service_name
                service_name=$(basename "$service_dir")
                echo "Checking service: $service_name"

                if [ ! -f "$service_dir/package.json" ]; then
                        echo "[$service_name] No package.json found, skipping..."
                        continue
                fi

                if ! grep -q '"dev"' "$service_dir/package.json"; then
                        echo "[$service_name] No dev script found, skipping..."
                        continue
                fi

                echo "Starting $service_name in background..."
                (
                        cd "$service_dir"
                        echo "[$service_name] Installing dependencies..."
                        bun install
                        echo "[$service_name] Running bun run dev..."
                        exec bun run dev
                ) >"$PROJECT_DIR/.zscripts/mini-service-${service_name}.log" 2>&1 &

                local service_pid=$!
                echo "[$service_name] Started in background (PID: $service_pid)"
                echo "[$service_name] Log: $PROJECT_DIR/.zscripts/mini-service-${service_name}.log"
                disown "$service_pid" 2>/dev/null || true
                started_count=$((started_count + 1))
        done

        echo "Mini-services startup completed. Started $started_count service(s)."
        log_step_end "Starting mini-services"
}

wait_for_service() {
        local host="$1"
        local port="$2"
        local service_name="$3"
        local max_attempts="${4:-60}"
        local attempt=1

        echo "Waiting for $service_name to be ready on $host:$port..."

        while [ "$attempt" -le "$max_attempts" ]; do
                if curl -s --connect-timeout 2 --max-time 5 "http://$host:$port" >/dev/null 2>&1; then
                        echo "$service_name is ready!"
                        return 0
                fi

                echo "Attempt $attempt/$max_attempts: $service_name not ready yet, waiting..."
                sleep 1
                attempt=$((attempt + 1))
        done

        echo "ERROR: $service_name failed to start within $max_attempts seconds"
        return 1
}

cleanup() {
        if [ -n "${DEV_PID:-}" ] && kill -0 "$DEV_PID" >/dev/null 2>&1; then
                echo "Stopping Next.js dev server (PID: $DEV_PID)..."
                kill "$DEV_PID" >/dev/null 2>&1 || true
        fi
}

trap cleanup EXIT INT TERM

cd "$PROJECT_DIR"

if ! command -v bun >/dev/null 2>&1; then
        echo "ERROR: bun is not installed or not in PATH"
        exit 1
fi

log_step_start "bun install"
echo "[BUN] Installing dependencies..."
bun install
log_step_end "bun install"

log_step_start "bun run db:push"
echo "[BUN] Setting up database..."
bun run db:push
log_step_end "bun run db:push"

# ── Backend server selection ────────────────────────────────────────────
# The Turbopack dev server (bun run dev) uses ~1.7 GB RSS and gets OOM-killed
# on this 3.9 GB / no-swap machine — especially during deploy builds. The
# pre-built standalone production server uses only ~135 MB RSS and is fully
# functional. Prefer the standalone server for stable serving; fall back to
# the dev server only if the standalone build is missing.
STANDALONE_SERVER="$PROJECT_DIR/.next/standalone/server.js"

if [ -f "$STANDALONE_SERVER" ]; then
    log_step_start "Starting Next.js standalone server (low-memory)"
    echo "[SERVER] Using standalone production server (~135 MB RSS, OOM-safe)"
    echo "[SERVER] If you need hot-reload dev mode, run 'bun run dev' manually."
    (
        cd "$PROJECT_DIR"
        export NODE_ENV=production
        export HOSTNAME=0.0.0.0
        export PORT=3000
        exec bun "$STANDALONE_SERVER"
    ) >"$PROJECT_DIR/.zscripts/standalone-server.log" 2>&1 &
    DEV_PID=$!
    log_step_end "Starting Next.js standalone server (low-memory)"
else
    log_step_start "Building standalone server (first run)"
    echo "[SERVER] Standalone build not found — running 'bun run build'..."
    bun run build
    log_step_end "Building standalone server (first run)"

    if [ -f "$STANDALONE_SERVER" ]; then
        log_step_start "Starting Next.js standalone server (low-memory)"
        echo "[SERVER] Using standalone production server (~135 MB RSS, OOM-safe)"
        (
            cd "$PROJECT_DIR"
            export NODE_ENV=production
            export HOSTNAME=0.0.0.0
            export PORT=3000
            exec bun "$STANDALONE_SERVER"
        ) >"$PROJECT_DIR/.zscripts/standalone-server.log" 2>&1 &
        DEV_PID=$!
        log_step_end "Starting Next.js standalone server (low-memory)"
    else
        log_step_start "Starting Next.js dev server (fallback)"
        echo "[SERVER] Standalone build failed — falling back to dev server"
        bun run dev &
        DEV_PID=$!
        log_step_end "Starting Next.js dev server (fallback)"
    fi
fi

log_step_start "Waiting for Next.js server"
wait_for_service "localhost" "3000" "Next.js server"
log_step_end "Waiting for Next.js server"

log_step_start "Health check"
echo "[BUN] Performing health check..."
curl -fsS localhost:3000 >/dev/null
echo "[BUN] Health check passed"
log_step_end "Health check"

start_mini_services

echo "Next.js server is running in background (PID: $DEV_PID)."
echo "Use 'kill $DEV_PID' to stop it."
disown "$DEV_PID" 2>/dev/null || true
unset DEV_PID

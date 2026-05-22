#!/usr/bin/env bash
# Swif.ai — Start all services for local demo
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
GOBIN="${GOBIN:-$(command -v go 2>/dev/null || echo /opt/homebrew/bin/go)}"

echo "╔══════════════════════════════════════════════════════════╗"
echo "║            Swif.ai Shadow AI Governance Demo             ║"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# ── 1. Build Go backend ──────────────────────────────────────────────────────
echo "▶ Building Go backend..."
cd "$ROOT/backend"
"$GOBIN" build -o swif-backend . 2>&1
echo "  ✓ Backend binary ready"

# ── 2. Start Go backend in background ───────────────────────────────────────
echo "▶ Starting Go backend on :8080..."
"$ROOT/backend/swif-backend" &
BACKEND_PID=$!
echo "  ✓ Backend PID: $BACKEND_PID"

# ── 3. Start React dashboard ─────────────────────────────────────────────────
echo "▶ Starting React dashboard on :3000..."
cd "$ROOT/dashboard"
npm run dev &
DASHBOARD_PID=$!
echo "  ✓ Dashboard PID: $DASHBOARD_PID"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════════════"
echo "  🛡️  Swif.ai services running:"
echo ""
echo "  Backend API  →  http://localhost:8080/api/events"
echo "  Dashboard    →  http://localhost:3000"
echo ""
echo "  Chrome Extension:"
echo "  1. Open chrome://extensions"
echo "  2. Enable 'Developer mode'"
echo "  3. 'Load unpacked' → select: $ROOT/extension"
echo "══════════════════════════════════════════════════════════"
echo ""
echo "  Press Ctrl+C to stop all services."
echo ""

# ── Cleanup on exit ──────────────────────────────────────────────────────────
cleanup() {
  echo ""
  echo "Shutting down..."
  kill "$BACKEND_PID"   2>/dev/null || true
  kill "$DASHBOARD_PID" 2>/dev/null || true
  echo "All services stopped."
}
trap cleanup INT TERM

wait

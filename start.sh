#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
.venv/bin/python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log --no-proxy-headers &
api=$!
trap 'kill "$api" 2>/dev/null || true' EXIT
npm --prefix frontend run dev

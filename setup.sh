#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for tool in node npm; do command -v "$tool" >/dev/null || { echo 'Install Node.js 22.12+ with npm from nodejs.org'; exit 1; }; done
command -v ollama >/dev/null || echo 'Install Ollama from https://ollama.com/download and run ollama serve'
if [[ ! -x .venv/bin/python ]]; then
  py=$(command -v python3.12 || command -v python3 || true)
  [[ -n "$py" ]] || { echo 'Install Python 3.12 with venv'; exit 1; }
  "$py" -m venv .venv
fi
.venv/bin/python -m pip install --upgrade pip setuptools wheel
.venv/bin/python -m pip install -r backend/requirements.txt
npm --prefix frontend ci --prefer-offline --no-audit --no-fund
[[ -e .env ]] || cp .env.example .env
.venv/bin/python scripts/check.py

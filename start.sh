#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed or not on PATH." >&2
  echo "Install Node.js 20+ and try again." >&2
  exit 1
fi

exec node "$SCRIPT_DIR/scripts/server-ctl.mjs" start "$@"

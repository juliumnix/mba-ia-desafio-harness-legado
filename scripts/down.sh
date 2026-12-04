#!/usr/bin/env bash
# Para tudo que o `up` desta cópia subiu, sem afetar outras cópias:
#   bash scripts/down.sh
# Os dados (banco e anexos) ficam nos volumes da cópia; para apagá-los
# também, use: bash scripts/down.sh -v
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

eval "$(bash scripts/copy-env.sh)"

if [ "${1:-}" = "-v" ]; then
  docker compose down -v
  echo "Balcão (cópia ${BALCAO_COPY}) parado e volumes apagados."
else
  docker compose down
  echo "Balcão (cópia ${BALCAO_COPY}) parado. Volumes preservados (use -v para apagar)."
fi

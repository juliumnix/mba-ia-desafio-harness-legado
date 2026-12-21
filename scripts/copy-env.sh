#!/usr/bin/env bash
# Calcula a identidade desta cópia do Balcão (usado por up.sh e down.sh).
# A identidade deriva do caminho absoluto do repo, então dois worktrees (ou
# dois clones) nunca colidem, mesmo com o mesmo nome de diretório.
# Imprime exports para serem avaliados pelo chamador:
#   eval "$(bash scripts/copy-env.sh)"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE="$(basename "$ROOT" | tr '[:upper:]' '[:lower:]' | tr -c 'a-z0-9' '-')"
HASH="$(node "$ROOT/scripts/util.mjs" hash "$ROOT")"
COPY="${BASE}-${HASH}"
echo "export BALCAO_COPY='${COPY}'"
echo "export COMPOSE_PROJECT_NAME='balcao-${COPY}'"
echo "export POSTGRES_DB='balcao_${COPY//-/_}'"

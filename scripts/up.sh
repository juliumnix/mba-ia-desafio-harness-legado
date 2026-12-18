#!/usr/bin/env bash
# Sobe todo o Balcão a partir de um clone limpo, com UM comando:
#   bash scripts/up.sh
#
# O que ele faz:
#   1. instala as dependências no host (api, web, blackbox) e gera o Prisma
#      Client — necessário para os gates e o hook de pre-commit;
#   2. escolhe portas livres (4000/5173/5432 quando livres, senão as próximas)
#      e um banco/volume próprios desta cópia, para dois worktrees rodarem
#      ao mesmo tempo sem se ver;
#   3. sobe API, worker, front e banco com `docker compose up`;
#   4. instala o hook de pre-commit (gates antes de cada commit);
#   5. espera a API responder e imprime os endereços desta cópia.
#
# Rodar de novo sem `down` funciona: compose, migrations e seed são
# idempotentes. Para parar tudo desta cópia: bash scripts/down.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

eval "$(bash scripts/copy-env.sh)"

# Porta livre: a padrão quando livre, senão a próxima livre a partir dela.
free_port() {
  python3 -c "
import socket, sys
port = int(sys.argv[1])
while True:
    s = socket.socket()
    try:
        s.bind(('127.0.0.1', port))
        print(port)
        break
    except OSError:
        port += 1
    finally:
        s.close()
" "$1"
}

export DB_PORT="${DB_PORT:-$(free_port 5432)}"
export API_PORT="${API_PORT:-$(free_port 4000)}"
export WEB_PORT="${WEB_PORT:-$(free_port 5173)}"

echo "Cópia: ${BALCAO_COPY} (banco ${POSTGRES_DB}, API :${API_PORT}, front :${WEB_PORT}, DB :${DB_PORT})"

echo "==> instalando dependências no host (gates e hook precisam delas)..."
(cd api && npm ci --ignore-scripts --no-audit --no-fund)
(cd web && npm ci --ignore-scripts --no-audit --no-fund)
(cd blackbox && npm ci --ignore-scripts --no-audit --no-fund)
bash scripts/prisma-generate.sh

echo "==> subindo os serviços com docker compose..."
docker compose up -d --build

echo "==> instalando o hook de pre-commit..."
# `.git` é um arquivo (não um diretório) em um `git worktree`: pergunte ao git onde ficam os hooks.
HOOKS_DIR="$(git rev-parse --git-path hooks)"
mkdir -p "$HOOKS_DIR"
cp scripts/pre-commit "$HOOKS_DIR/pre-commit"
chmod +x "$HOOKS_DIR/pre-commit"

echo "==> esperando a API responder..."
for _ in $(seq 1 60); do
  if curl -fsS "http://localhost:${API_PORT}/api/health" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
curl -fsS "http://localhost:${API_PORT}/api/health" >/dev/null

echo
echo "Balcão no ar (cópia ${BALCAO_COPY}):"
echo "  API:    http://localhost:${API_PORT}"
echo "  Front:  http://localhost:${WEB_PORT}"
echo "  Banco:  localhost:${DB_PORT}/${POSTGRES_DB}"
echo "  Anexos: volume docker 'uploads' desta cópia (/data/uploads no container da API)"
echo "  Parar:  bash scripts/down.sh"

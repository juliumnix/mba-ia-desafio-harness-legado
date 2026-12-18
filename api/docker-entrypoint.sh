#!/usr/bin/env bash
# Entrypoint da API e do worker: gera o .env a partir das variáveis do
# container, espera o banco, (só na API) aplica as migrations e roda a seed
# (idempotente), e então executa o comando passado (API ou worker).
set -e

cat > .env <<EOF
DATABASE_URL=${DATABASE_URL}
JWT_SECRET=${JWT_SECRET:-dev-secret}
AI_MODE=${AI_MODE:-fake}
OPENAI_API_KEY=${OPENAI_API_KEY:-}
UPLOAD_DIR=${UPLOAD_DIR:-/data/uploads}
PORT=${PORT:-4000}
TRIAGE_INTERVAL_MS=${TRIAGE_INTERVAL_MS:-2000}
FRONT_ORIGIN=${FRONT_ORIGIN:-http://localhost:5173}
EOF

until pg_isready -h db -p 5432 -U balcao -d "${POSTGRES_DB:-balcao}" -q; do
  sleep 1
done

# Só a API (RUN_BOOTSTRAP=1) aplica migrations e seed; o worker sobe depois,
# quando a API já está saudável (depends_on no compose).
if [ "${RUN_BOOTSTRAP:-}" = "1" ]; then
  npx prisma migrate deploy
  npm run seed
fi

exec "$@"

#!/usr/bin/env bash
# Gera o Prisma Client em api/ (necessário para o tsc e para rodar a API).
# Tenta o caminho normal primeiro; se o download dos engines falhar (redes
# com proxy restritivo bloqueiam o fetch do Node), baixa os mesmos binários
# com curl e aponta para eles via variáveis de ambiente.
set -e
cd "$(dirname "$0")/../api"

if npx prisma generate; then
  exit 0
fi

echo "prisma generate direto falhou; tentando baixar os engines com curl..." >&2
HASH=$(node -e "console.log(require('./node_modules/@prisma/engines-version').enginesVersion)")
TARGET=$(node -e "require('./node_modules/@prisma/get-platform').getBinaryTargetForCurrentPlatform().then(console.log)")
DIR="/tmp/prisma-engines-${HASH}"
mkdir -p "$DIR"
curl -fsSL -o "$DIR/schema-engine.gz" "https://binaries.prisma.sh/all_commits/${HASH}/${TARGET}/schema-engine.gz"
curl -fsSL -o "$DIR/libquery_engine.so.node.gz" "https://binaries.prisma.sh/all_commits/${HASH}/${TARGET}/libquery_engine.so.node.gz"
gunzip -f "$DIR/schema-engine.gz" "$DIR/libquery_engine.so.node.gz"
chmod +x "$DIR/schema-engine" "$DIR/libquery_engine.so.node"
PRISMA_SCHEMA_ENGINE_BINARY="$DIR/schema-engine" \
  PRISMA_QUERY_ENGINE_LIBRARY="$DIR/libquery_engine.so.node" \
  npx prisma generate

# O generate com engine via variável de ambiente não copia o engine para
# dentro do client gerado — sem isso, a API/seed não encontram o engine em
# runtime sem a variável. Copia para node_modules/.prisma/client/, um dos
# locais que o Prisma Client procura, com o nome esperado para a plataforma.
case "$TARGET" in
  *windows*) ENGINE_NAME="query_engine-${TARGET}.dll.node" ;;
  *darwin*) ENGINE_NAME="libquery_engine-${TARGET}.dylib.node" ;;
  *) ENGINE_NAME="libquery_engine-${TARGET}.so.node" ;;
esac
cp "$DIR/libquery_engine.so.node" "node_modules/.prisma/client/${ENGINE_NAME}"
cp "$DIR/libquery_engine.so.node" "node_modules/@prisma/client/${ENGINE_NAME}"
echo "engine copiado para node_modules/.prisma/client/${ENGINE_NAME} (runtime sem variável de ambiente)"

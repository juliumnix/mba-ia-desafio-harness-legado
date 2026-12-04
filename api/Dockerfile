# Imagem da API e do worker de triagem (mesma imagem, comandos diferentes).
FROM node:22-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates postgresql-client \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
# --ignore-scripts: o postinstall do @prisma/engines baixa os binários com o
# fetch do Node, que falha atrás de alguns proxies; os engines são baixados
# com curl logo abaixo (mesmos binários, mesmo hash) e apontados via env.
RUN npm ci --ignore-scripts

# Engines do Prisma baixados com curl (o download via Node falha em redes com
# proxy restritivo). O hash vem do pacote @prisma/engines-version instalado,
# então acompanha a versão do Prisma do package.json.
RUN HASH=$(node -e "console.log(require('./node_modules/@prisma/engines-version').enginesVersion)") \
  && mkdir -p /opt/prisma-engines \
  && curl -fsSL -o /opt/prisma-engines/schema-engine.gz "https://binaries.prisma.sh/all_commits/${HASH}/debian-openssl-3.0.x/schema-engine.gz" \
  && curl -fsSL -o /opt/prisma-engines/libquery_engine.so.node.gz "https://binaries.prisma.sh/all_commits/${HASH}/debian-openssl-3.0.x/libquery_engine.so.node.gz" \
  && gunzip /opt/prisma-engines/schema-engine.gz /opt/prisma-engines/libquery_engine.so.node.gz \
  && chmod +x /opt/prisma-engines/schema-engine /opt/prisma-engines/libquery_engine.so.node

ENV PRISMA_SCHEMA_ENGINE_BINARY=/opt/prisma-engines/schema-engine \
  PRISMA_QUERY_ENGINE_LIBRARY=/opt/prisma-engines/libquery_engine.so.node

COPY prisma ./prisma
RUN npx prisma generate
# O generate com engine via variável de ambiente não copia o engine para
# dentro do client gerado; copia para os locais que o Prisma Client procura
# em runtime, para a API funcionar mesmo sem as variáveis acima.
RUN cp /opt/prisma-engines/libquery_engine.so.node node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node \
  && cp /opt/prisma-engines/libquery_engine.so.node node_modules/@prisma/client/libquery_engine-debian-openssl-3.0.x.so.node

COPY src ./src
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

EXPOSE 4000
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["npm", "run", "start"]

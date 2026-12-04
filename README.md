# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria
e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o
admin acompanha as estatísticas. A API registra o log de todas as
requisições e respostas.

- `api/`: API em Express + Prisma, worker de triagem e seed.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API.
- `scripts/`: subida, descida, gates e hook de pre-commit.
- `kit-gates/`: kit que planta uma violação de cada regra e confere se os
  gates a barram.
- `docs/`: documentação dos gates (`docs/gates.md`) e registro de incidentes
  (`docs/incidentes.md`).

## Pré-requisitos

- Node.js 22 ou superior
- Docker com `docker compose`

## Como subir — um comando

A partir da raiz do repo:

```bash
bash scripts/up.sh
```

Ele instala as dependências no host, escolhe portas livres e um banco
próprios desta cópia, sobe banco, API, worker e front com `docker compose`,
instala o hook de pre-commit e imprime os endereços da cópia. Rodar de novo
sem `down` funciona: compose, migrations e seed são idempotentes.

Para parar tudo desta cópia (sem afetar outras cópias):

```bash
bash scripts/down.sh
```

Duas cópias ao mesmo tempo (dois worktrees, por exemplo) funcionam: cada uma
tem seu projeto compose, suas portas, seu banco e sua pasta de anexos. O
`up` imprime os endereços de cada cópia.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## IA

Por padrão a API usa o modo fake (`AI_MODE=fake`), que classifica os
chamados por palavras-chave e não precisa de chave nenhuma. Para usar a
OpenAI, coloque `AI_MODE=openai` e preencha `OPENAI_API_KEY` no `.env` da
API (veja `api/.env.example`).

## Testes

**Unitários**, dentro de `api/` (não precisam de banco):

```bash
cd api && npm test
```

**Integração**, dentro de `api/`. Usam um banco separado, `balcao_test`:

```bash
docker compose exec db psql -U balcao -c "CREATE DATABASE balcao_test"
cd api
DATABASE_URL=postgresql://balcao:balcao@localhost:5432/balcao_test npx prisma migrate deploy
npm run test:integration
```

**Caixa-preta**, com a API e o worker no ar, a partir da raiz:

```bash
cd blackbox && npm test
```

## Gates

Um comando roda todas as verificações (tipos, lint, testes, camadas,
imports circulares, código sem uso e as duas regras próprias) e lista uma
violação por linha:

```bash
node scripts/gates.mjs
```

Detalhe de cada regra em `docs/gates.md`. O hook de pre-commit roda os
gates antes de cada commit e bloqueia o commit quando eles falham. Para
conferir se os gates barram cada tipo de violação:

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs"
```

## Entregável

- **Subir e descer com um comando:** `bash scripts/up.sh` traz API, worker,
  front e banco de pé a partir de um clone limpo; `bash scripts/down.sh`
  para tudo desta cópia. Duas cópias (worktrees) rodam ao mesmo tempo, cada
  uma com suas portas, seu banco, sua pasta de anexos e seu worker.
- **Gates:** `node scripts/gates.mjs` barra as dez invariantes G1–G10 e as
  duas regras próprias G11 e G12 (ver `docs/gates.md`), com uma linha por
  violação (ID da regra + arquivo); `kit-gates/verificar.sh` comprova.
- **Hook de pre-commit:** roda os gates antes de cada commit e bloqueia o
  commit quando eles falham; fica ativo depois do `up`, sem passo extra.
- **`AGENTS.md`:** ponto de entrada dos agentes (máx. 60 linhas); `CLAUDE.md`
  aponta para ele. Todo comando e caminho citado existe e funciona.
- **Registro de incidentes:** `docs/incidentes.md` registra erros reais de
  agentes e a mudança no harness que impede a repetição, com o hash do
  commit de cada mudança.
- **API inalterada:** rotas, corpos, status e códigos de erro são os mesmos
  de antes — a suíte caixa-preta é o contrato. Contas da seed e IA fake por
  padrão também não mudaram.

## Desenvolvimento local (sem Docker)

Com o banco no ar (`docker compose up -d db` ou um Postgres local), dá para
rodar cada parte no host:

```bash
cd api && cp .env.example .env   # ajuste DATABASE_URL se preciso
npm run seed                      # idempotente
npm run dev                       # API em http://localhost:4000
npm run worker                    # worker de triagem (outro terminal)
cd ../web && npm run dev          # front em http://localhost:5173
```

## Problemas comuns

- **Chamado fica "Em triagem" para sempre**: o worker não está rodando.
- **Erro de CORS no navegador**: abra o front no endereço impresso pelo
  `up` (a porta muda por cópia) e confira `FRONT_ORIGIN` na API.
- **Os anexos sumiram**: cada cópia tem sua pasta de anexos (volume
  `uploads` do compose da cópia, `/data/uploads` no container da API).
- **"Prisma Client did not initialize yet"**: rode `bash scripts/prisma-generate.sh`
  dentro de `api/` (ele baixa os engines com curl se o download direto falhar).

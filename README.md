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

## Como rodar

### Pré-requisitos

- Node.js 22 ou superior
- Docker com `docker compose`
- Git

Os scripts de ambiente (`scripts/up.sh`, `scripts/down.sh`) só dependem de Docker,
Git e Node: a escolha de portas livres e a espera pela API são feitas em Node
(`scripts/util.mjs`).

### Subir — um comando

A partir da raiz do repo:

```bash
bash scripts/up.sh
```

Ele instala as dependências no host, escolhe portas livres e um banco
próprios desta cópia, sobe banco, API, worker e front com `docker compose`,
instala o hook de pre-commit e imprime os endereços da cópia. Rodar de novo
sem `down` funciona: compose, migrations e seed são idempotentes.

No final, o `up` informa os endereços **desta cópia**:

```text
Balcão no ar (cópia <nome>-<hash>):
  API:    http://localhost:<porta>
  Front:  http://localhost:<porta>
  Banco:  localhost:<porta>/<nome do banco>
  Anexos: volume docker <projeto>_uploads (/data/uploads no container da API)
```

Cada cópia tem o seu volume de anexos (`balcao-<cópia>_uploads`). Para listar
os anexos de uma cópia: `docker compose exec api ls /data/uploads` (rodado na
raiz daquela cópia). Subir de novo sem `down` mantém as portas da cópia.

### Derrubar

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

Regras e ferramenta de cada uma (detalhe e motivações em
[`docs/gates.md`](docs/gates.md)):

| Regra | O que barra | Ferramenta |
|---|---|---|
| G1 | erro de tipo em `api/` e `web/` | `tsc --noEmit` |
| G2 | lint com erro/warning, `any` explícito, variável/import sem uso, comentário de supressão | ESLint (`typescript-eslint`) + varredura de supressões |
| G3 | teste unitário da API falhando | `vitest` |
| G4 | `api/src/http/` importando `@prisma/client` ou `api/src/repositories/` | análise da AST dos imports |
| G5 | `process.env` fora de `api/src/config/`; `import.meta.env` fora de `web/src/config/` | análise da AST |
| G6 | `api/src/services/` importando `express`, `multer` ou `api/src/http/` (inclui import só de tipo) | análise da AST dos imports |
| G7 | `openai` importado fora de `api/src/integrations/` | análise da AST dos imports |
| G8 | `web/` importando arquivos de `api/` (inclui import só de tipo e re-export) | análise da AST dos imports |
| G9 | import circular em `api/src/` e `web/src/` | `madge --circular` |
| G10 | arquivo, export (inclui tipo) ou dependência sem uso | `knip` |
| G11 (própria) | `console.*` direto em `api/src/` e `web/src/` (só `api/src/infra/logger.ts` pode) | análise da AST |
| G12 (própria) | teste unitário importando `@prisma/client` ou `api/src/http/` | análise da AST dos imports |

**Exemplos de violação das regras próprias** (versionados em
`gates/exemplos-violacao/`, fora de `api/src` e `web/src`):

```bash
# G11
cp gates/exemplos-violacao/G11-console-log.ts api/src/services/ && node scripts/gates.mjs; rm api/src/services/G11-console-log.ts
# G12
cp gates/exemplos-violacao/G12-teste-com-prisma.test.ts api/src/services/ && node scripts/gates.mjs; rm api/src/services/G12-teste-com-prisma.test.ts
```

Cada comando termina com uma linha `G11 ...` / `G12 ...` e código de saída 1.
O hook de pre-commit roda os gates antes de cada commit e bloqueia o commit
quando eles falham. Para conferir se os gates barram cada tipo de violação:

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs"
```

## Decisões

- **Como as cópias foram isoladas.** `scripts/copy-env.sh` deriva a
  identidade da cópia do caminho absoluto do repo (nome + hash): daí saem o
  nome do projeto do `docker compose` (`balcao-<cópia>`), o banco
  (`balcao_<cópia>`) e, por consequência, os volumes de banco e de anexos
  e o worker, todos por projeto. O `up` escolhe portas livres para API,
  front e banco; o front é construído com `VITE_API_URL` apontando para a
  API **da própria cópia** e a API aceita só a origem do front da cópia
  (`FRONT_ORIGIN`). O `down` só derruba o projeto da cópia. O hook é
  instalado no diretório de hooks que o git informa (funciona em worktree).
- **Como as violações existentes foram corrigidas** (nada foi escondido, não
  há supressão nem exclusão de arquivo): rotas passaram a usar services por
  `api/src/container.ts` em vez de Prisma/repositórios (G4); `process.env`
  e `import.meta.env` foram centralizados em `config/` (G5); `HttpError`
  foi para `domain/`, services não conhecem Express (G6); `openai` ficou
  só em `integrations/` (G7); o front ganhou os próprios tipos em
  `web/src/domain/` (G8); o ciclo entre `ticket-service` e
  `notification-service` foi desfeito (G9); código morto, `lodash` e
  `axios` sem uso foram removidos (G10). A API HTTP não mudou: a suíte
  caixa-preta do repositório base passa nas duas cópias.
- **O que mudou na documentação para agentes.** O `CLAUDE.md` antigo
  (comandos inexistentes, portas fixas, `any` liberado) saiu e agora aponta
  para o [`AGENTS.md`](AGENTS.md), que é um índice de até 60 linhas (subir,
  derrubar, gates, contas da seed, regras de camada e onde está o detalhe).
  Todo comando e caminho citado nele existe. Os gates são a documentação
  executável das regras de camada.
- **Registro de incidentes.** Erros reais de agentes e a mudança no harness
  que impede a repetição, com o hash do commit:
  [`docs/incidentes.md`](docs/incidentes.md).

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

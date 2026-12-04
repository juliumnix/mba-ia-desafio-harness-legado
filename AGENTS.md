# AGENTS.md — Balcão (ponto de entrada dos agentes)

Central de chamados: API Express + Prisma, worker de triagem (IA fake por
padrão, sem chave), front React + Vite. Leia o README antes de mexer.

## Comandos (todos a partir da raiz do repo)

- Subir tudo (banco, API, worker, front): `bash scripts/up.sh`
- Parar esta cópia: `bash scripts/down.sh`
- Gates: `node scripts/gates.mjs` — tem que passar antes de commitar.
- Testes unitários da API: `cd api && npm test`
- Testes caixa-preta (API + worker no ar): `cd blackbox && npm test`
- Gerar o Prisma Client: `bash scripts/prisma-generate.sh`

## Contas da seed

- admin `admin@balcao.dev` / `Admin@123`
- atendente `agente@balcao.dev` / `Agente@123`
- cliente `cliente@balcao.dev` / `Cliente@123`

## Regras de camadas (os gates barram; detalhe em docs/gates.md)

- `api/src/http/` não importa `@prisma/client` nem `api/src/repositories/` (rotas usam os services via `api/src/container.ts`).
- `api/src/services/` não importa `express`, `multer` nem `api/src/http/`.
- `openai` só em `api/src/integrations/`; IA fake por padrão (`AI_MODE=fake`).
- `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/`; `web/` nunca importa arquivos de `api/` (tipos do front em `web/src/domain/`).
- Sem `any`, sem variável/import sem uso, sem `console.*` direto (use o
  logger em `api/src/infra/logger.ts`), sem comentário de supressão
  (`eslint-disable`, `@ts-ignore`, etc.).
- Sem arquivo, export ou dependência sem uso; sem import circular.
- Testes unitários (`api/src/**/*.test.ts`) usam fakes: não importam
  `@prisma/client` nem `api/src/http/`; não precisam de banco.

## Estrutura

- `api/src/`: `config/` (env), `domain/` (tipos e erros), `http/` (rotas e middlewares), `services/` (regras), `repositories/` (Prisma), `integrations/` (IA), `jobs/` (worker), `infra/` (logger), `container.ts`
- `api/prisma/`: `schema.prisma`, `seed.ts` (idempotente), migrations.
- `web/src/`: `api/` (cliente HTTP), `domain/` (tipos), `pages/`,
  `components/`, `config/` (URL da API).
- `scripts/`: `up.sh`, `down.sh`, `gates.mjs`, `pre-commit`,
  `prisma-generate.sh`, `copy-env.sh`.
- `docs/`: `gates.md` (todas as regras), `incidentes.md` (erros reais e o
  que o harness aprendeu com cada um).
- `kit-gates/`: planta uma violação de cada regra e confere se os gates a
  barram — `bash kit-gates/verificar.sh . "node scripts/gates.mjs"`.

## O que NÃO mudar

- API HTTP (rotas, corpos, status, códigos de erro): a suíte caixa-preta é
  o contrato. Nem as contas da seed, nem o modo fake por padrão.
- Pastas e arquivos fixos: `api/src/main.ts`, `api/src/config/`,
  `api/src/domain/`, `api/src/http/`, `api/src/services/`,
  `api/src/repositories/`, `api/src/integrations/`,
  `api/src/jobs/triage-worker.ts`, `web/src/`, `web/src/main.tsx`,
  `api/src/**/*.test.ts`. Pode criar outros, não renomeie nem mova estes.
- Stack: Express, Prisma, Postgres, React, Vite. O worker continua sendo
  um processo separado da API.

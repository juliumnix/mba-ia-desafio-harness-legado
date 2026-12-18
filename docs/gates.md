# Gates do Balcão

Comando único, a partir da raiz do repo:

```bash
node scripts/gates.mjs
```

Ele roda **todas** as verificações sem parar na primeira falha e termina com
uma linha por violação, no formato `G<n> <arquivo> <detalhe>`, e sai com
código 1 quando há ao menos uma. Sem violação, imprime `gates: OK` e sai 0.
O hook de pre-commit (`scripts/pre-commit`, instalado por `scripts/up.sh`)
roda esse mesmo comando antes de cada commit.

## Regras obrigatórias (G1–G10)

| Regra | O que barra | Como é verificado |
|---|---|---|
| G1 | Erro de tipo em `api/` ou `web/` | `tsc --noEmit` nos dois projetos |
| G2 | Lint com erro ou aviso em `api/` ou `web/`; `any` explícito; variável/import sem uso; comentários de supressão (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`) em `api/src/` e `web/src/` | ESLint (`typescript-eslint`) + varredura de supressões |
| G3 | Teste unitário da API falhando (`api/src/**/*.test.ts`) | `vitest run` em `api/` |
| G4 | Algo em `api/src/http/` importa `@prisma/client` ou qualquer módulo de `api/src/repositories/` (vale import só de tipo) | Análise da AST dos imports |
| G5 | `process.env` fora de `api/src/config/` (inclui alias e desestruturação: `const { env } = process`, `process['env']`, `globalThis.process.env`); `import.meta.env` fora de `web/src/config/` | Análise da AST |
| G6 | Algo em `api/src/services/` importa `express`, `multer` ou qualquer módulo de `api/src/http/` (vale import só de tipo) | Análise da AST dos imports |
| G7 | Pacote `openai` importado fora de `api/src/integrations/` | Análise da AST dos imports |
| G8 | Algo em `web/` importa arquivos de `api/` (vale import só de tipo e re-export `export { X } from '...'`) | Análise da AST dos imports (o front tem seus próprios tipos em `web/src/domain/`) |
| G9 | Import circular em `api/src/` ou `web/src/` | `madge --circular` |
| G10 | Arquivo sem uso, export (inclui tipo) sem uso ou dependência declarada sem uso em `api/` e `web/` | `knip` (configs em `api/knip.json` e `web/knip.json`) |

As regras de import (G4, G6, G7, G8) valem para `import`, `export ... from`,
`import('x')`, `require('x')`, `import x = require('x')` e tipos
`import('x').T`. A G5 também pega `import process from 'node:process'`,
`import { env } from 'process'`, `(process as any)[chave]` (chave dinâmica) e,
no front, `import.meta['env']` e `const m = import.meta`. A G10 não ignora
export usado só no próprio arquivo.

Violações devem ser **corrigidas, não escondidas**: não existe exceção por
arquivo nas verificações, exceto as que definem a própria regra (ex.:
`api/src/config/` em G5, `api/src/infra/logger.ts` em G11).

## Regras próprias (G11–G12)

### G11 — Sem `console.*` direto em `api/src/` e `web/src/`

**Motivação.** `console.log` espalhado pelo código mistura log de depuração
com log de operação, não tem nível nem formato, e vaza para a saída sem
contexto (qual requisição, qual chamado). Todo log passa pelo logger
centralizado em `api/src/infra/logger.ts`, que emite uma linha JSON por
evento, com nível (`info`/`error`) e contexto — é ele que alimenta o log de
requisições/respostas da API (`api/src/http/middlewares/request-log.ts`).
No front não há log direto: erros de API aparecem na tela, não no console.

**Exceção que define a regra:** só `api/src/infra/logger.ts` pode usar
`console.*`.

**Exemplo de violação versionado:** `gates/exemplos-violacao/G11-console-log.ts`.
Para ver o gate falhar: copie o arquivo para `api/src/services/`,
rode `node scripts/gates.mjs` (vai aparecer uma linha `G11 ...`) e apague o
arquivo depois.

### G12 — Testes unitários não importam `@prisma/client` nem `api/src/http/`

**Motivação.** O teste unitário (`api/src/**/*.test.ts`) tem que rodar sem
banco e sem HTTP, rápido e em qualquer máquina — é o que garante que um
agente consegue rodar a suíte inteira antes de cada mudança. Se o teste
importa o Prisma ou uma rota, ele deixa de ser unitário: passa a depender
do banco, fica lento e quebra por motivo alheio à unidade testada. Serviços
são testados com repositórios falsos (ver `api/src/services/*.test.ts`); o
acesso real ao banco é coberto pelos testes de integração
(`api/test/integration/`) e pelos testes caixa-preta (`blackbox/`).

**Exemplo de violação versionado:** `gates/exemplos-violacao/G12-teste-com-prisma.test.ts`.
Para ver o gate falhar: copie o arquivo para `api/src/services/`,
rode `node scripts/gates.mjs` (vai aparecer uma linha `G12 ...`) e apague o
arquivo depois.

## Kit de verificação

`kit-gates/` planta uma violação de cada regra, por vez, roda o comando de
gates e confere se a violação aparece na lista final com o ID e o arquivo
certos — e desfaz tudo no final. Para rodar (o repo precisa estar com o
`git status` limpo):

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs"
```

Para testar uma regra só:

```bash
bash kit-gates/verificar.sh . "node scripts/gates.mjs" G4
```

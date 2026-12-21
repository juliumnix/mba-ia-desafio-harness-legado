# Registro de incidentes

Erros reais cometidos por agentes neste repositório, o que o harness
aprendeu com cada um e o commit da mudança que impede a repetição.
Para conferir um incidente: `git show --stat <hash>`.

> Nota sobre os hashes: os incidentes 1 a 6 vieram de um trabalho feito
> localmente em vários commits, mas o push inicial para o fork foi feito via
> conector GitHub, que cria um único commit (squash). Por isso eles apontam
> para `b189c72af438543277b8ec1b331890449434672e`, que contém todas as
> mudanças. Os incidentes 7 a 10 têm commits próprios no histórico.

## 6. O kit achou dois furos no próprio comando de gates

**O que aconteceu.** Na primeira rodada do `kit-gates/verificar.sh`, 17
das 19 violações foram barradas, mas duas passaram: um teste falhando
(G03) não foi barrado porque o vitest emite códigos ANSI no meio da linha
`FAIL` e o parse não casava; e um import circular no front (G09-b) não
foi barrado porque o gates tentava rodar `web/node_modules/.bin/madge`,
que não existe (o madge só está instalado na api). No teste do hook,
outros dois furos: linhas de "Configuration hints" do knip viravam
violações G10 fantasmas, e o hook calculava a raiz do repo com um caminho
relativo que só funcionava instalado em `.git/hooks/`.

**Mudança no harness.** `scripts/gates.mjs` limpa ANSI antes de parsear
a saída do vitest, usa o binário do madge da api para os dois projetos e
encerra a seção do knip em qualquer cabeçalho que não seja `Unused ...`;
`scripts/pre-commit` encontra a raiz subindo a partir do próprio script
(o incidente 7 refinou isso: hoje usa `git rev-parse --show-toplevel`, com a
busca a partir do script como reserva). Depois das correções, o kit completo passou 19/19.

**Commits:** `b189c72a`

## 1. `npm ci` e `prisma generate` falham atrás de proxy (ECONNRESET)

**O que aconteceu.** Na VM de desenvolvimento, o `npm ci` da API falhava
no postinstall do `@prisma/engines` e o `npx prisma generate` abortava com
`ECONNRESET`: o download dos engines do Prisma via fetch do Node é
resetado pelo proxy, embora o mesmo download funcione com `curl`. O agente
ficou preso repetindo o comando que sempre falhava do mesmo jeito.

**Mudança no harness.** `scripts/prisma-generate.sh` tenta o caminho normal
e, se falhar, baixa os mesmos engines com `curl` e os copia para dentro do
client gerado (sem isso, a API e a seed falhavam em runtime com "could not
locate the Query Engine" quando rodadas sem a variável de ambiente). O
`Dockerfile` da API usa a mesma estratégia (curl + cópia do engine).

**Commit:** `b189c72a`

## 2. Seed não-idempotente quebrava o `up` repetido

**O que aconteceu.** A seed original criava os usuários com `create`: no
segundo `up` (sem `down`), ela falhava com "Unique constraint failed" e o
agente tinha que apagar o banco (`docker compose down -v`) e começar do
zero. O enunciado exige que rodar o `up` de novo funcione.

**Mudança no harness.** Seed reescrita com `upsert` por e-mail e criação
de chamados de exemplo só quando inexistentes; `scripts/up.sh` roda
migrations + seed a cada subida. Verificado: dois `up` seguidos, logins da
seed continuam funcionando. (Uma corrida entre API e worker que ainda
duplicava os chamados de exemplo foi achada depois: ver incidente 9.)

**Commit:** `b189c72a`

## 3. `CLAUDE.md` desatualizado ensinava práticas que os gates barram

**O que aconteceu.** O `CLAUDE.md` antigo descrevia uma estrutura que não
existe mais (`api/src/controllers/`, testes em `api/tests/`), mandava usar
`any` para "destravar" o TypeScript, `console.log` para depurar, portas
fixas (4000/5173/5432) e `kill -9` quando a porta estava ocupada. Um agente
seguindo essas instruções introduzia violações de camada e de lint.

**Mudança no harness.** `CLAUDE.md` passa a apontar para o `AGENTS.md`
novo (ponto único de entrada, ≤ 60 linhas, com os comandos reais, as
regras de camadas e o que não pode mudar). Os gates G2 (sem `any` e sem
variável/import sem uso) e G11 (sem `console.*` direto) barram essas
práticas mesmo que alguém volte a sugeri-las.

**Commit:** `b189c72a`

## 4. Mapeamento encontrou violações de camada e código morto

**O que aconteceu.** Antes de qualquer mudança, o mapeamento encontrou:
rotas importando o Prisma e repositórios diretamente (G4), `process.env`
espalhado pela API e `import.meta.env` espalhado pelo front (G5), services
importando `express` e módulos de `http/` (G6), `openai` importado numa
rota (G7), front importando tipos de `api/src/` (G8), import circular
entre `ticket-service` e `notification-service` (G9) e código morto
(`api/src/utils/legacy-sla.ts` sem uso, `lodash` e `axios` declarados sem
uso, `formatCurrency` sem uso) (G10).

**Mudança no harness.** Refatoração das camadas (services via
`api/src/container.ts`, `HttpError` em `domain/`, env centralizado em
`config/`, tipos do front em `web/src/domain/`, fim do ciclo) e o comando
de gates (`scripts/gates.mjs`, regras G1–G10 + G11–G12) com o
`kit-gates/verificar.sh`, que planta uma violação de cada regra e confere
se os gates a barram.

**Commit:** `b189c72a`

## 5. Docker não sobe containers nesta VM

**O que aconteceu.** Nesta VM, o `dockerd` não consegue criar a bridge
(`operation not permitted` no netlink), o containerd não extrai camadas
(overlay com `nouserxattr`) e o `runc` não inicia containers ("unable to
create session key"). Ou seja: `docker compose up` não roda aqui, embora
o `docker compose config` valide e as imagens estejam presentes.

**Mudança no harness.** O `up` não depende só do Docker para deixar o
ambiente utilizável: ele instala as dependências no host e gera o Prisma
Client, então gates, hook de pre-commit e testes rodam no host mesmo sem
containers. A verificação de comportamento (duas cópias, blackbox,
triagem, anexos) foi feita com os serviços no host e está registrada no
relatório de entrega; o `docker compose up` em si precisa de uma máquina
com Docker normal (é o ambiente do avaliador). Este incidente fica
registrado para ninguém perder tempo tentando "consertar" o Docker da VM.

**Commit:** `b189c72a`

## 7. `up.sh` e o hook quebravam em `git worktree`

**O que aconteceu.** O `up.sh` copiava o hook para `.git/hooks/pre-commit`,
mas num `git worktree` o `.git` é um arquivo (não um diretório): o `cp`
falhava e a segunda cópia ficava sem hook. Além disso, o diretório de
hooks é compartilhado entre o repo e seus worktrees, e o hook achava a raiz
subindo a partir do próprio script: rodava os gates da cópia onde foi
instalado, não os da árvore que estava sendo commitada. O agente que montou
o `up` só tinha testado com um clone.

**Mudança no harness.** `scripts/up.sh` pergunta ao git onde ficam os hooks
(`git rev-parse --git-path hooks`) e `scripts/pre-commit` pega a raiz com
`git rev-parse --show-toplevel` (com a busca a partir do script como
reserva). Fica valendo a regra do enunciado: o hook precisa funcionar em
cada cópia, sem passo extra.

**Commit:** `d9e54689ff190460853b808c0bf2a475341597e0`

## 8. Gates G5 e G8 deixavam passar variações da mesma violação

**O que aconteceu.** Uma revisão independente plantou variações das regras
que o kit-gates não cobre: `const { env } = process`, `process['env'].X`,
`globalThis.process.env.X` (G5) e `export { X } from '../../api/...` /
`export * from ...` no front (G8). Os gates só reconheciam a forma
`process.env` literal e o `import` simples, então o agente que escrevesse
a mesma violação de outro jeito passaria sem aviso.

**Mudança no harness.** `scripts/gates.mjs` passou a resolver alias e
desestruturação de `process`, acesso por colchetes e `globalThis`, e a
tratar re-exports como imports; `docs/gates.md` descreve as formas cobertas.

**Commit:** `d9e54689ff190460853b808c0bf2a475341597e0`

## 9. Front fora do ar fora da porta 5173, portas trocadas no `up` repetido e seed em dobro

**O que aconteceu.** Uma revisão independente do fluxo do avaliador achou
três falhas que o agente não viu porque só testou uma cópia na porta
padrão: (a) o compose passava `WEB_PORT=<porta do host>` ao contêiner do
front, o `vite preview` escutava nela, mas o mapeamento é `<host>:5173`, e
o front de qualquer cópia fora da 5173 não respondia; (b) rodar o `up` de
novo sem `down` escolhia outras portas (a própria cópia ocupava as
anteriores) e recriava os contêineres; (c) API e worker rodavam
migrations e seed ao mesmo tempo no entrypoint e criavam chamados de
exemplo em dobro.

**Mudança no harness.** `docker-compose.yml` fixa a porta interna do front
em 5173; `scripts/up.sh` reaproveita as portas que a cópia já publica e
informa o nome real do volume de anexos; só a API faz o bootstrap
(`RUN_BOOTSTRAP=1` em `api/docker-entrypoint.sh`) e o worker só sobe quando
a API está saudável. Verificado com duas cópias (portas 4000/5173 e
4001/5174), blackbox do base 51/51 nas duas e três subidas seguidas com 3
chamados de exemplo.

**Commit:** `c5244d9a0321cc9b8811fbc9a6b8f404ddb585ee`

## 10. Gates não reconheciam formas dinâmicas da mesma violação

**O que aconteceu.** A mesma revisão plantou `await import('openai')`,
`import('../repositories/...')`, `require(...)`, `import x from
'node:process'`, `(process as any)[chave]`, `import.meta['env']` e um export
usado só no próprio arquivo. Os gates só viam `import` estático e o knip
estava com `ignoreExportsUsedInFile`, então a violação aparecia como outra
regra (ou em nenhuma).

**Mudança no harness.** `scripts/gates.mjs` passou a tratar `import()`,
`require()`, `import x = require()` e tipos `import('x').T` como imports
(G4, G6, G7, G8) e a reconhecer aliases e acesso dinâmico a `process`
(G5) e `import.meta` no front; `api/knip.json` e `web/knip.json` não
ignoram mais export usado só no próprio arquivo (13 exports sem uso foram
removidos). `kit-gates` continua 19/19.

**Commit:** `c5244d9a0321cc9b8811fbc9a6b8f404ddb585ee`

## 11. Scripts de ambiente dependiam de python3, md5sum e curl no host

**O que aconteceu.** A revisão do avaliador apontou que o `scripts/up.sh`
chamava `python3` para achar uma porta livre, e o README listava `python3`
entre os pré-requisitos. Olhando o resto dos scripts, havia mais duas
dependências escondidas do mesmo tipo: `md5sum` em `scripts/copy-env.sh`
(não existe no macOS) e `curl` para esperar a API em `scripts/up.sh`. A
máquina de quem roda o harness só tem Docker, Git e Node, e na do agente
"funcionava" porque ela tinha tudo isso instalado.

**Mudança no harness.** Regra para os scripts de ambiente: só Docker, Git e
Node. A escolha de porta livre, o hash do caminho da cópia e a espera pela
API passaram para `scripts/util.mjs` (`free-port`, `hash`, `wait-http`); o
nome do projeto compose e do banco de cada cópia continua o mesmo, porque o
hash é o mesmo md5. O README deixou de listar `python3`. O `curl` que sobra
em `scripts/prisma-generate.sh` é só o plano B para redes com proxy
restritivo (o caminho normal usa o Node). Verificado subindo duas cópias
com `python3`, `md5sum` e `curl` bloqueados no PATH: subida, subida repetida
(mesmas portas), segunda cópia em outras portas, gates e `down` passaram.

**Commit:** `bbeb7dd82cdac8c8651519b1f5604d8c50264f70`

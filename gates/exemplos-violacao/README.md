# Exemplos de violação das regras próprias

Estes arquivos são **exemplos versionados** das regras próprias G11 e G12
(motivação em `docs/gates.md`). Eles moram aqui, fora de `api/src/` e
`web/src/`, justamente para não violarem os gates por si sós.

Para ver cada gate falhar, copie o arquivo para o lugar indicado no
cabeçalho dele, rode `node scripts/gates.mjs` e apague a cópia depois:

```bash
cp gates/exemplos-violacao/G11-console-log.ts api/src/services/exemplo-console.ts
node scripts/gates.mjs   # mostra: G11 api/src/services/exemplo-console.ts ...
rm api/src/services/exemplo-console.ts

cp gates/exemplos-violacao/G12-teste-com-prisma.test.ts api/src/services/exemplo.test.ts
node scripts/gates.mjs   # mostra: G12 api/src/services/exemplo.test.ts ...
rm api/src/services/exemplo.test.ts
```

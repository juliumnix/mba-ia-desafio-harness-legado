// EXEMPLO DE VIOLAÇÃO da regra própria G12 (ver docs/gates.md).
// NÃO commite este arquivo dentro de api/src/ — ele existe só para mostrar
// o gate falhar. Para testar:
//   cp gates/exemplos-violacao/G12-teste-com-prisma.test.ts api/src/services/exemplo.test.ts
//   node scripts/gates.mjs   # aparece: G12 api/src/services/exemplo.test.ts ...
//   rm api/src/services/exemplo.test.ts
import { describe, expect, it } from 'vitest'
import { PrismaClient } from '@prisma/client'

describe('exemplo que importa o Prisma no teste unitário', () => {
  it('cria o client sem conectar', () => {
    const prisma = new PrismaClient()
    expect(prisma).toBeDefined()
  })
})

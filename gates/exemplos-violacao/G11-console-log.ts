// EXEMPLO DE VIOLAÇÃO da regra própria G11 (ver docs/gates.md).
// NÃO commite este arquivo dentro de api/src/ — ele existe só para mostrar
// o gate falhando. Para testar:
//   cp gates/exemplos-violacao/G11-console-log.ts api/src/services/exemplo-console.ts
//   node scripts/gates.mjs   # aparece: G11 api/src/services/exemplo-console.ts ...
//   rm api/src/services/exemplo-console.ts
export function exemploComConsole(valor: string): string {
  console.log('depuração solta', valor)
  return valor.trim()
}

// Único lugar da API que escreve no console (exceção que define a regra G11).
// Todo o resto do código usa este logger; `console.*` direto em api/src é
// violação de gate. Formato: uma linha por evento, com nível e contexto.
export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    console.log(JSON.stringify({ level: 'info', message, ...meta }))
  },
  error(message: string, meta?: Record<string, unknown>) {
    console.error(JSON.stringify({ level: 'error', message, ...meta }))
  },
}

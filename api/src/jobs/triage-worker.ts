import { prisma } from '../repositories/prisma'
import { env } from '../config/env'
import { classifyTicket } from '../integrations/ai-client'
import { logger } from '../infra/logger'

const interval = env.TRIAGE_INTERVAL_MS

async function runOnce() {
  const tickets = await prisma.ticket.findMany({
    where: { triageStatus: 'pending' },
    orderBy: { createdAt: 'asc' },
    take: 10,
  })

  for (const ticket of tickets) {
    try {
      const result = await classifyTicket(ticket)
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { category: result.category, priority: result.priority, triageStatus: 'done' },
      })
      logger.info('chamado triado', { ticketId: ticket.id, category: result.category, priority: result.priority })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error('falha na triagem', { ticketId: ticket.id, error: message })
      await prisma.ticket.update({ where: { id: ticket.id }, data: { triageStatus: 'failed' } })
    }
  }
}

async function loop() {
  try {
    await runOnce()
  } catch (err) {
    logger.error('erro no worker', { error: err instanceof Error ? err.message : String(err) })
  }
  setTimeout(loop, interval)
}

logger.info('worker de triagem rodando', { intervalMs: interval })
loop()

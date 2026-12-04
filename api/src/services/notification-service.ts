import { formatTicketRef } from '../domain/ticket'
import { logger } from '../infra/logger'

export function notifyAssignee(ticket: { id: string; title: string }, assigneeId: string) {
  logger.info('chamado atribuido', { ticket: formatTicketRef(ticket), assigneeId })
}

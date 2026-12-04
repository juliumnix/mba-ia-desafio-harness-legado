// Composição da API: único lugar que liga repositórios a serviços.
// As rotas (api/src/http/) importam os serviços daqui — nunca repositórios
// nem o Prisma diretamente (invariante G4).
import { attachmentRepository } from './repositories/attachment-repository'
import { databaseHealth } from './repositories/health-repository'
import { replyRepository } from './repositories/reply-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { HealthService } from './services/health-service'
import { StatsService } from './services/stats-service'
import { TicketService } from './services/ticket-service'

export const authService = new AuthService(userRepository)
export const ticketService = new TicketService(ticketRepository, replyRepository)
export const attachmentService = new AttachmentService(attachmentRepository, ticketService)
export const statsService = new StatsService(ticketRepository)
export const healthService = new HealthService(databaseHealth)

import { TicketStats } from '../domain/ticket'
import { TicketRepository } from '../repositories/ticket-repository'

export class StatsService {
  constructor(private tickets: TicketRepository) {}

  stats(): Promise<TicketStats> {
    return this.tickets.stats()
  }
}

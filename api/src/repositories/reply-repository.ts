import { prisma } from './prisma'
import { TicketReply } from '../domain/ticket'

export interface ReplyRepository {
  create(data: { ticketId: string; authorId: string; body: string }): Promise<TicketReply>
}

export class PrismaReplyRepository implements ReplyRepository {
  create(data: { ticketId: string; authorId: string; body: string }): Promise<TicketReply> {
    return prisma.reply.create({
      data,
      include: { author: { select: { id: true, name: true, role: true } } },
    }) as unknown as Promise<TicketReply>
  }
}

export const replyRepository = new PrismaReplyRepository()

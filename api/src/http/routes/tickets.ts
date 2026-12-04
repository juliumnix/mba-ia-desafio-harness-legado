import { Request, Router } from 'express'
import multer from 'multer'
import { asyncHandler, HttpError } from '../errors'
import { requireAuth } from '../middlewares/auth'
import { Ticket, TicketDetails, TicketReply } from '../../domain/ticket'
import { suggestReply } from '../../integrations/ai-client'
import { attachmentService, authService, ticketService } from '../../container'

const router = Router()
const upload = multer({ storage: multer.memoryStorage() })

export function toTicketJson(t: Ticket) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    category: t.category,
    priority: t.priority,
    triageStatus: t.triageStatus,
    customerId: t.customerId,
    assigneeId: t.assigneeId,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }
}

function toReplyJson(r: TicketReply) {
  return {
    id: r.id,
    ticketId: r.ticketId,
    authorId: r.authorId,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    author: r.author,
  }
}

function requireUser(req: Request) {
  const user = req.user
  if (!user) throw new HttpError(401, 'unauthorized', 'Token ausente')
  return user
}

router.use(requireAuth)

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await ticketService.list(requireUser(req), req.query)
    res.json({ ...result, items: result.items.map(toTicketJson) })
  }),
)

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const ticket = await ticketService.create(requireUser(req), req.body)
    res.status(201).json(toTicketJson(ticket))
  }),
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const ticket: TicketDetails | null = await ticketService.getDetails(requireUser(req), req.params.id)
    if (!ticket) throw new HttpError(404, 'not_found', 'Chamado não encontrado')
    res.json({
      ...toTicketJson(ticket),
      replies: ticket.replies.map(toReplyJson),
      attachments: ticket.attachments,
    })
  }),
)

router.post(
  '/:id/assign',
  asyncHandler(async (req, res) => {
    const ticket = await ticketService.assign(requireUser(req), req.params.id)
    res.json(toTicketJson(ticket))
  }),
)

router.post(
  '/:id/resolve',
  asyncHandler(async (req, res) => {
    const ticket = await ticketService.resolve(requireUser(req), req.params.id)
    res.json(toTicketJson(ticket))
  }),
)

router.post(
  '/:id/replies',
  asyncHandler(async (req, res) => {
    const reply = await ticketService.addReply(requireUser(req), req.params.id, req.body)
    res.status(201).json(toReplyJson(reply as TicketReply))
  }),
)

router.post(
  '/:id/attachments',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const file = req.file
    const attachment = await attachmentService.upload(
      {
        user: requireUser(req),
        file: file
          ? { originalname: file.originalname, mimetype: file.mimetype, size: file.size, buffer: file.buffer }
          : undefined,
      },
      req.params.id,
    )
    res.status(201).json(attachment)
  }),
)

router.post(
  '/:id/suggest-reply',
  asyncHandler(async (req, res) => {
    const user = requireUser(req)
    if (user.role === 'customer') {
      throw new HttpError(403, 'forbidden', 'Só atendentes e admins podem pedir sugestão')
    }
    const ticket = await ticketService.getById(user, req.params.id)
    const customer = await authService.getById(ticket.customerId)
    const customerName = customer ? customer.name : 'cliente'
    const suggestion = await suggestReply({ customerName, title: ticket.title, description: ticket.description })
    res.json({ suggestion })
  }),
)

export default router

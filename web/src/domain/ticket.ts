export type Role = 'customer' | 'agent' | 'admin'

export type TicketStatus = 'open' | 'in_progress' | 'resolved'

export type TicketCategory = 'billing' | 'technical' | 'account' | 'other'

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'

export type TriageStatus = 'pending' | 'done' | 'failed'

export interface Ticket {
  id: string
  title: string
  description: string
  status: TicketStatus
  category: TicketCategory | null
  priority: TicketPriority | null
  triageStatus: TriageStatus
  customerId: string
  assigneeId: string | null
  createdAt: string
  updatedAt: string
}

export interface TicketReply {
  id: string
  ticketId: string
  authorId: string
  body: string
  createdAt: string
  author: { id: string; name: string; role: string }
}

export interface TicketAttachment {
  id: string
  ticketId: string
  originalName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export type TicketDetail = Ticket & {
  replies: TicketReply[]
  attachments: TicketAttachment[]
}

export interface TicketPage {
  items: Ticket[]
  page: number
  pageSize: number
  total: number
}

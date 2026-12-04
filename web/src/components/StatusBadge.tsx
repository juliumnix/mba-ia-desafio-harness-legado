import { statusLabels } from '../utils/format'
import type { TicketStatus } from '../domain/ticket'

export default function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge badge-${status}`}>{statusLabels[status] || status}</span>
}

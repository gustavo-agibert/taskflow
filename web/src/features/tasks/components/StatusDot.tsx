import { cn } from '@/lib/utils'
import { STATUS_DOT, type Status } from '../statuses'

export function StatusDot({ status, className }: { status: Status; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('size-2 shrink-0 rounded-full', STATUS_DOT[status.color], className)}
    />
  )
}

import { ArrowRightLeftIcon, ChevronDownIcon } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Status, StatusBook } from '../statuses'
import type { Task } from '../useTaskActions'
import { StatusDot } from './StatusDot'

// The task's status as a badge; clicking it offers only the statuses the
// transitions allow from here, in the user's order.
export function StatusMenu({
  task,
  status,
  book,
  disabled,
  onMove,
  compact,
}: {
  task: Task
  status: Status
  book: StatusBook
  disabled?: boolean
  onMove: (status: Status) => void
  // An icon button (on the board, the column already names the status).
  compact?: boolean
}) {
  const next = book.statuses.filter((s) => status.nextStatuses.some((n) => n.id === s.id))
  const badge = (
    <>
      <StatusDot status={status} />
      {/* Long custom names are cut (shorter on phones), so a list row's
          details stay within its fixed height. The full name is in the
          trigger's label, or the tooltip of the read-only badge. */}
      <span
        className="max-w-24 min-w-0 truncate sm:max-w-40"
        title={next.length === 0 ? status.name : undefined}
      >
        {status.name}
      </span>
    </>
  )
  const className =
    'inline-flex h-5 items-center gap-1.5 rounded-md border px-2 text-xs font-medium'

  if (next.length === 0 && compact) return null
  if (next.length === 0) {
    return (
      <span className={className} data-test="task-status">
        {badge}
      </span>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`Status of "${task.title}": ${status.name}. Change status`}
        data-test="task-status"
        className={
          compact
            ? 'touch-hit text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring/50 inline-flex size-7 items-center justify-center rounded-md outline-none focus-visible:ring-2 [&_svg]:size-4'
            : `${className} touch-hit max-w-full min-w-0 hover:bg-muted focus-visible:ring-ring/50 outline-none focus-visible:ring-2`
        }
      >
        {compact ? (
          <ArrowRightLeftIcon aria-hidden />
        ) : (
          <>
            {badge}
            <ChevronDownIcon aria-hidden className="size-3" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-auto">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Move to</DropdownMenuLabel>
          {next.map((target) => (
            <DropdownMenuItem key={target.id} onClick={() => onMove(target)}>
              <StatusDot status={target} />
              {target.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

import { CalendarIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import type { ReactNode } from 'react'
import { memo, useRef } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { dueLabel } from '../dates'
import { useEditing } from '../editing'
import { isShiftedClick } from '../shiftedClick'
import { checkboxTarget, useStatuses } from '../statuses'
import { PRIORITY_LABELS } from '../taskSchema'
import { useTaskActions, type Task } from '../useTaskActions'
import { StatusMenu } from './StatusMenu'
import { TaskEditor } from './TaskEditor'

const PRIORITY_STYLES = {
  HIGH: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
  MEDIUM:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  LOW: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400',
} as const

// Memoized: Apollo keeps unchanged task objects referentially stable, so a
// change to one task re-renders only that row.
type Props = {
  task: Task
  // Drag handle, given by SortableTaskList in manual sort.
  handle?: ReactNode
  // Props from dnd-kit for the row (ref, transform style, drag state).
  rowProps?: React.LiHTMLAttributes<HTMLLIElement> & { ref?: React.Ref<HTMLLIElement> }
  // 'board': a compact card for a narrow column (the handle sits top-right,
  // the actions share the footer row so the title gets the full width).
  variant?: 'list' | 'board'
}

export const TaskItem = memo(function TaskItem({
  task,
  handle,
  rowProps,
  variant = 'list',
}: Props) {
  const { editing, open: startEditing, close: stopEditing } = useEditing(task.id)
  const { changeStatus, deleteTask } = useTaskActions()
  const book = useStatuses()
  const status = book.byId.get(task.status.id)
  // Hidden where the transitions don't allow the checkbox's move.
  const toggleTarget = checkboxTarget(book, status)
  const pendingSave = task.id.startsWith('temp-') // optimistic, not on the server yet
  // One delete per row, however many clicks land before it re-renders.
  const deleting = useRef(false)
  const onDelete = () => {
    if (deleting.current) return
    deleting.current = true
    void deleteTask(task).finally(() => {
      deleting.current = false // back after a refusal: deletable again
    })
  }

  if (editing) {
    return (
      <li {...rowProps}>
        <TaskEditor task={task} onDone={stopEditing} />
      </li>
    )
  }

  const checkbox = toggleTarget ? (
    <Checkbox
      checked={task.completed}
      disabled={pendingSave}
      onCheckedChange={() => void changeStatus(task, toggleTarget)}
      aria-label={`Move "${task.title}" to ${toggleTarget.name}`}
      className="mt-0.5"
    />
  ) : (
    <span aria-hidden className="size-4 shrink-0" /> // keeps titles aligned
  )
  const title = (
    <p
      className={cn(
        'text-sm break-words',
        variant === 'board' && 'leading-snug font-medium',
        task.completed && 'text-muted-foreground line-through',
      )}
    >
      {task.title}
    </p>
  )
  const description = task.description && (
    <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">{task.description}</p>
  )
  const statusMenu = status && (
    <StatusMenu
      compact={variant === 'board'}
      task={task}
      status={status}
      book={book}
      disabled={pendingSave}
      onMove={(target) => void changeStatus(task, target)}
    />
  )
  const priority = (
    <Badge variant="outline" className={PRIORITY_STYLES[task.priority]}>
      {PRIORITY_LABELS[task.priority]}
    </Badge>
  )
  const due = task.dueOn && (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs',
        task.overdue ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground',
      )}
    >
      <CalendarIcon aria-hidden className="size-3" />
      <time dateTime={task.dueOn}>{dueLabel(task.dueOn)}</time>
    </span>
  )
  const actions = (className?: string, extra?: ReactNode) => (
    // Always visible on touch screens; revealed on hover/focus on desktop.
    <div
      className={cn(
        'flex gap-1 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100',
        className,
      )}
    >
      {extra}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit "${task.title}"`}
        disabled={pendingSave}
        onClick={startEditing}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete "${task.title}"`}
        disabled={pendingSave}
        onClick={onDelete}
      >
        <Trash2Icon />
      </Button>
    </div>
  )
  const itemProps = {
    ...rowProps,
    'aria-busy': pendingSave || undefined,
    'data-test': 'task',
    onClickCapture: (event: React.MouseEvent) => {
      if (isShiftedClick(task.id, event)) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }

  if (variant === 'board') {
    return (
      <li
        {...itemProps}
        className={cn(
          'group bg-background hover:border-foreground/20 rounded-lg border p-3 shadow-xs transition-colors',
          pendingSave && 'opacity-60',
          rowProps?.className,
        )}
      >
        <div className="flex items-start gap-2.5">
          {checkbox}
          <div className="min-w-0 flex-1">
            {title}
            {description}
          </div>
          {handle}
        </div>
        {/* Priority and due date wrap among themselves; the actions keep
            their place on the right (no row of their own when hidden). */}
        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            {priority}
            {due}
          </div>
          {actions('-my-1 -mr-1.5 shrink-0 gap-0', statusMenu)}
        </div>
      </li>
    )
  }

  return (
    <li
      {...itemProps}
      className={cn(
        'group hover:bg-muted/50 flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors',
        pendingSave && 'opacity-60',
        rowProps?.className,
      )}
    >
      {handle}
      {checkbox}
      <div className="min-w-0 flex-1">
        {title}
        {description}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {statusMenu}
          {priority}
          {due}
        </div>
      </div>
      {actions()}
    </li>
  )
})

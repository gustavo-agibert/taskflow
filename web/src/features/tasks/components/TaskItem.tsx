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
import { PRIORITY_STYLES } from '../priorityStyles'
import { StatusMenu } from './StatusMenu'
import { TaskEditor } from './TaskEditor'
import { LIST_ROW } from '../listRow'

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
  // In the list every row has the same height (see LIST_ROW): the title
  // and the description get one line each, cut with an ellipsis; the full
  // text is in the tooltip and the editor.
  const title = (
    <p
      title={variant === 'list' ? task.title : undefined}
      className={cn(
        'text-sm break-words',
        variant === 'board' && 'leading-snug font-medium',
        variant === 'list' && 'line-clamp-1 shrink-0',
        task.completed && 'text-muted-foreground line-through',
      )}
    >
      {task.title}
    </p>
  )
  const description = task.description && (
    <p
      title={variant === 'list' ? task.description : undefined}
      className={cn(
        'text-muted-foreground mt-0.5 text-xs whitespace-pre-line',
        variant === 'list' ? 'line-clamp-1 shrink-0' : 'line-clamp-2',
      )}
    >
      {task.description}
    </p>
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
        'inline-flex items-center gap-1 text-xs whitespace-nowrap',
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
        // overflow-hidden on the row, not its details, so focus rings (inside
        // the padding) aren't cut while nothing spills into the next row. On
        // touch screens the status menu's enlarged tap area can lose a couple
        // of pixels at the row's bottom edge; the visible button never does.
        'group hover:bg-muted/50 flex items-start gap-3 overflow-hidden px-3 py-2.5 transition-colors',
        LIST_ROW,
        pendingSave && 'opacity-60',
        rowProps?.className,
      )}
    >
      {handle}
      {checkbox}
      {/* Title and description at the top, status and details at the bottom,
          so rows without a description keep the same shape. */}
      <div className="flex h-full min-w-0 flex-1 flex-col">
        {title}
        {description}
        <div className="mt-auto flex min-w-0 flex-wrap items-center gap-2 pt-1.5">
          {statusMenu}
          {priority}
          {due}
        </div>
      </div>
      {actions()}
    </li>
  )
})

import { CalendarIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import type { ReactNode } from 'react'
import { memo, useRef, useState, type MouseEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { dueLabel } from '../dates'
import { PRIORITY_LABELS } from '../taskSchema'
import { useTaskActions, type Task } from '../useTaskActions'
import { TaskEditor } from './TaskEditor'

const PRIORITY_STYLES = {
  HIGH: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
  MEDIUM:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  LOW: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400',
} as const

// A row can vanish on the first click (deleted, or completed in the Pending
// view). The next row then slides up under the pointer, and the second
// click of a double-click would delete or complete *that* task. Browsers
// number the clicks of a multi-click in `detail`, by position and time,
// whatever element they land on: drop every click after the first.
// Keyboard activation has detail 0, so it is never affected.
function dropRepeatClicks(event: MouseEvent) {
  if (event.detail > 1) {
    event.preventDefault()
    event.stopPropagation()
  }
}

// Memoized: Apollo keeps unchanged task objects referentially stable, so a
// change to one task re-renders only that row.
type Props = {
  task: Task
  // Drag handle, given by SortableTaskList in manual sort.
  handle?: ReactNode
  // Props from dnd-kit for the row (ref, transform style, drag state).
  rowProps?: React.LiHTMLAttributes<HTMLLIElement> & { ref?: React.Ref<HTMLLIElement> }
}

export const TaskItem = memo(function TaskItem({ task, handle, rowProps }: Props) {
  const [editing, setEditing] = useState(false)
  const { setCompleted, deleteTask } = useTaskActions()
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
        <TaskEditor task={task} onDone={() => setEditing(false)} />
      </li>
    )
  }

  return (
    <li
      {...rowProps}
      aria-busy={pendingSave || undefined}
      data-test="task"
      onClickCapture={dropRepeatClicks}
      className={cn(
        'group hover:bg-muted/50 flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors',
        pendingSave && 'opacity-60',
        rowProps?.className,
      )}
    >
      {handle}
      <Checkbox
        checked={task.completed}
        disabled={pendingSave}
        onCheckedChange={(checked) => void setCompleted(task, checked === true)}
        aria-label={
          task.completed ? `Mark "${task.title}" as pending` : `Mark "${task.title}" as completed`
        }
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-sm break-words',
            task.completed && 'text-muted-foreground line-through',
          )}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">{task.description}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={PRIORITY_STYLES[task.priority]}>
            {PRIORITY_LABELS[task.priority]}
          </Badge>
          {task.dueOn && (
            <span
              className={cn(
                'inline-flex items-center gap-1 text-xs',
                task.overdue
                  ? 'font-medium text-red-600 dark:text-red-400'
                  : 'text-muted-foreground',
              )}
            >
              <CalendarIcon aria-hidden className="size-3" />
              <time dateTime={task.dueOn}>{dueLabel(task.dueOn)}</time>
            </span>
          )}
        </div>
      </div>
      {/* Always visible on touch screens; revealed on hover/focus on desktop. */}
      <div className="flex gap-1 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Edit "${task.title}"`}
          disabled={pendingSave}
          onClick={() => setEditing(true)}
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
    </li>
  )
})

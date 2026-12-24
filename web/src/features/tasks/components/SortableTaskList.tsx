import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVerticalIcon } from 'lucide-react'
import { memo, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { afterIdFor } from '../reorder'
import { useTaskActions, type Task } from '../useTaskActions'
import { TaskItem } from './TaskItem'

// Memoized, and its row props are memoized on the drag state: during a drag
// only rows whose transform actually changes re-render, and TaskItem's own
// memo still skips unchanged rows.
const SortableTask = memo(function SortableTask({ task }: { task: Task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: task.id.startsWith('temp-') })
  const translate = CSS.Translate.toString(transform)

  const rowProps = useMemo(
    () => ({
      ref: setNodeRef,
      style: { transform: translate, transition },
      // Solid while dragged: the row's translucent hover tint would let the
      // row underneath show through.
      className: cn(isDragging && 'bg-background hover:bg-background relative z-10 shadow-lg'),
    }),
    [setNodeRef, translate, transition, isDragging],
  )

  const handle = useMemo(
    () => (
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Reorder "${task.title}"`}
        // 28px target (WCAG 2.5.8 asks for at least 24px); the negative
        // margin keeps the icon where it was.
        className="touch-hit-y text-muted-foreground hover:text-foreground -my-1 -ml-2 inline-flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded active:cursor-grabbing"
      >
        <GripVerticalIcon className="size-4" />
      </button>
    ),
    [setActivatorNodeRef, attributes, listeners, task.title],
  )

  return <TaskItem task={task} rowProps={rowProps} handle={handle} />
})

// Screen-reader narration of a drag, in task titles rather than ids.
function announcements(tasks: Task[]): Announcements {
  const title = (id: string | number) => tasks.find((t) => t.id === id)?.title ?? 'task'
  const place = (id: string | number) =>
    `position ${tasks.findIndex((t) => t.id === id) + 1} of ${tasks.length}`
  return {
    onDragStart: ({ active }) => `Picked up "${title(active.id)}".`,
    onDragOver: ({ active, over }) =>
      over ? `"${title(active.id)}" moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      !over || over.id === active.id
        ? `"${title(active.id)}" dropped where it was.`
        : `"${title(active.id)}" dropped at ${place(over.id)}.`,
    onDragCancel: ({ active }) => `Reordering cancelled. "${title(active.id)}" is back in place.`,
  }
}

type Props = {
  tasks: Task[]
  // Lets the list pause infinite scroll while a drag is in progress.
  onDraggingChange?: (dragging: boolean) => void
}

// Manual order: drag by the handle with a mouse, or touch and hold it
// briefly (so a swipe still scrolls the page), or focus it and use Space /
// arrow keys / Space (Escape cancels).
export function SortableTaskList({ tasks, onDraggingChange }: Props) {
  const { moveTask } = useTaskActions()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    onDraggingChange?.(false)
    if (!over || active.id === over.id) return
    const ids = tasks.map((t) => t.id)
    const from = ids.indexOf(String(active.id))
    void moveTask(tasks[from], afterIdFor(ids, from, ids.indexOf(String(over.id))))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragStart={() => onDraggingChange?.(true)}
      onDragCancel={() => onDraggingChange?.(false)}
      onDragEnd={onDragEnd}
      // dnd-kit links these instructions to every handle (aria-describedby).
      accessibility={{
        announcements: announcements(tasks),
        screenReaderInstructions: {
          draggable:
            'To reorder, press Space, move with the arrow keys, then press Space again. Escape cancels.',
        },
      }}
    >
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul aria-label="Tasks" className="divide-y border-y">
          {tasks.map((task) => (
            <SortableTask key={task.id} task={task} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVerticalIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTaskActions, type Task } from '../useTaskActions'
import { TaskItem } from './TaskItem'

function SortableTask({ task }: { task: Task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: task.id.startsWith('temp-') })

  return (
    <TaskItem
      task={task}
      rowProps={{
        ref: setNodeRef,
        style: { transform: CSS.Translate.toString(transform), transition },
        className: cn(isDragging && 'bg-background relative z-10 shadow-lg'),
      }}
      handle={
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Reorder "${task.title}"`}
          aria-describedby="reorder-help"
          className="text-muted-foreground hover:text-foreground -ml-1 mt-0.5 cursor-grab touch-none rounded active:cursor-grabbing"
        >
          <GripVerticalIcon className="size-4" />
        </button>
      }
    />
  )
}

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
      over
        ? `"${title(active.id)}" dropped at ${place(over.id)}.`
        : `"${title(active.id)}" dropped.`,
    onDragCancel: ({ active }) => `Reordering cancelled. "${title(active.id)}" is back in place.`,
  }
}

// Manual order: drag by the handle with a mouse or touch, or focus the
// handle and use Space / arrow keys / Space (Escape cancels).
export function SortableTaskList({ tasks }: { tasks: Task[] }) {
  const { moveTask } = useTaskActions()
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const from = tasks.findIndex((t) => t.id === active.id)
    const to = tasks.findIndex((t) => t.id === over.id)
    const reordered = arrayMove(tasks, from, to)
    // The API places a task *after* another one (null = top), which stays
    // correct even when the list is filtered or only partly loaded.
    const afterId = to === 0 ? null : reordered[to - 1].id
    void moveTask(tasks[from], afterId)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: announcements(tasks),
        screenReaderInstructions: {
          draggable:
            'To reorder, press Space, move with the arrow keys, then press Space again. Escape cancels.',
        },
      }}
    >
      <p id="reorder-help" className="sr-only">
        Press Space to pick up, arrow keys to move, Space to drop, Escape to cancel.
      </p>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <ul aria-label="Tasks" className="space-y-1">
          {tasks.map((task) => (
            <SortableTask key={task.id} task={task} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

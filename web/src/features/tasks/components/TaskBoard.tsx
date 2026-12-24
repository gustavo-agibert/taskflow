import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDndContext,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { ChevronsLeftRightIcon, GripVerticalIcon, Minimize2Icon } from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { SortMode } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { setCollapsed, useCollapsed } from '../boardColumns'
import { TaskCountsQuery, TasksQuery } from '../operations'
import { canMove, type Status, useStatuses } from '../statuses'
import { useTaskActions, type Task } from '../useTaskActions'
import { StatusDot } from './StatusDot'
import { TaskItem } from './TaskItem'
import { PAGE_SIZE } from './TaskList'

type DragData = { task: Task; status?: Status }

// Left and right jump a dragged card to the next column it may go to
// (forbidden columns are disabled drop targets, so they're skipped).
const columnKeyboard: KeyboardCoordinateGetter = (event, { context }) => {
  const by = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0
  const { collisionRect, droppableRects, droppableContainers } = context
  if (!by || !collisionRect) return undefined
  const rects = droppableContainers
    .getEnabled()
    .map((container) => droppableRects.get(container.id))
    .filter((rect) => !!rect)
    .sort((a, b) => a.left - b.left)
  const x = collisionRect.left
  const target = by > 0 ? rects.find((r) => r.left > x + 1) : rects.findLast((r) => r.left < x - 1)
  if (!target) return undefined
  event.preventDefault()
  return { x: target.left + 8, y: target.top + 8 }
}

// A drop goes where the pointer is; the keyboard (no pointer) goes by the
// column the card was moved onto.
const dropTarget: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)

function announcements(name: (id: string | number) => string): Announcements {
  return {
    onDragStart: ({ active }) => `Picked up "${(active.data.current as DragData).task.title}".`,
    onDragOver: ({ active, over }) =>
      over
        ? `"${(active.data.current as DragData).task.title}" is over ${name(over.id)}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `"${(active.data.current as DragData).task.title}" moved to ${name(over.id)}.`
        : `"${(active.data.current as DragData).task.title}" dropped where it was.`,
    onDragCancel: ({ active }) =>
      `Move cancelled. "${(active.data.current as DragData).task.title}" is back in place.`,
  }
}

// The board: a column per status, in the user's order. Drag a card by its
// handle into another column to move it there; columns the transitions
// don't allow dim and refuse the drop. With the keyboard: focus a handle,
// Space, Left/Right, Space. The status menu on every card does the same
// without dragging (and is the easier way on touch screens).
export function TaskBoard({ search, sort }: { search: string; sort: SortMode }) {
  const book = useStatuses()
  const { changeStatus } = useTaskActions()
  const [dragged, setDragged] = useState<DragData | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeyboard }),
  )

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(null)
    const { task, status } = active.data.current as DragData
    const target = over && book.byId.get(String(over.id))
    if (!target || target.id === task.status.id) return
    if (!canMove(status, target)) return // the target was disabled; belt and braces
    void changeStatus(task, target)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={dropTarget}
      onDragStart={({ active }: DragStartEvent) => setDragged(active.data.current as DragData)}
      onDragCancel={() => setDragged(null)}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: announcements((id) => book.byId.get(String(id))?.name ?? 'a column'),
        screenReaderInstructions: {
          draggable:
            'To move this task to another status, press Space, choose a column with the left and right arrow keys, then press Space again. Escape cancels.',
        },
      }}
    >
      <div
        role="region"
        aria-label="Board"
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:snap-none"
      >
        {book.statuses.map((status) => (
          <BoardColumn key={status.id} status={status} search={search} sort={sort} />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="bg-background w-72 rounded-lg border px-3 py-2.5 text-sm shadow-lg">
            {dragged.task.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

function BoardColumn({ status, search, sort }: { status: Status; search: string; sort: SortMode }) {
  const collapsed = useCollapsed(status.id, status.kind === 'DONE')
  const { active } = useDndContext()
  const from = (active?.data.current as DragData | undefined)?.status
  // While dragging: may the card go here? Its own column isn't a target.
  const allowed = !active || (!!from && from.id !== status.id && canMove(from, status))
  const { setNodeRef, isOver } = useDroppable({ id: status.id, disabled: !allowed })
  const { data: countsData } = useQuery(TaskCountsQuery, { variables: { search: search || null } })
  const count = countsData?.statusCounts.find((c) => c.statusId === status.id)?.count

  const frame = cn(
    'bg-muted/50 flex shrink-0 snap-start flex-col rounded-lg border transition-[opacity,box-shadow]',
    active && !allowed && from?.id !== status.id && 'opacity-40',
    isOver && 'ring-primary ring-2',
  )

  if (collapsed) {
    // A narrow bar: still a drop target, so a card can be dropped on Done.
    return (
      <section
        ref={setNodeRef}
        aria-label={status.name}
        data-test="board-column"
        className={cn(frame, 'w-12 items-center py-3')}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Expand ${status.name}`}
          aria-expanded={false}
          onClick={() => setCollapsed(status.id, false)}
        >
          <ChevronsLeftRightIcon />
        </Button>
        {/* Only the name runs vertically: writing-mode on the whole stack
            would turn its column sideways and push the dot and count out. */}
        <div className="mt-3 flex flex-col items-center gap-2 text-sm font-medium">
          <StatusDot status={status} />
          <span className="[writing-mode:vertical-rl]">{status.name}</span>
          {count !== undefined && (
            <span
              className="text-muted-foreground text-xs tabular-nums"
              data-test={`column-count-${status.name}`}
            >
              {count}
            </span>
          )}
        </div>
      </section>
    )
  }

  return (
    <section
      ref={setNodeRef}
      aria-label={status.name}
      data-test="board-column"
      className={cn(frame, 'w-[85vw] max-w-80 sm:w-72')}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <StatusDot status={status} />
        <h2 className="text-sm font-medium">{status.name}</h2>
        {count !== undefined && (
          <span
            className="text-muted-foreground text-xs tabular-nums"
            data-test={`column-count-${status.name}`}
          >
            {count}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          aria-label={`Collapse ${status.name}`}
          aria-expanded
          onClick={() => setCollapsed(status.id, true)}
        >
          <Minimize2Icon />
        </Button>
      </header>
      <ColumnTasks status={status} search={search} sort={sort} />
    </section>
  )
}

// The same cached list the status's filter tab shows, so every cache rule
// and live update applies to the board as well.
function ColumnTasks({ status, search, sort }: { status: Status; search: string; sort: SortMode }) {
  const { data, error, networkStatus, fetchMore, refetch } = useQuery(TasksQuery, {
    variables: { statusId: status.id, search: search || null, sort, first: PAGE_SIZE },
    notifyOnNetworkStatusChange: true,
  })
  const connection = data?.tasks
  const tasks = connection?.edges?.flatMap((edge) => (edge?.node ? [edge.node] : [])) ?? []
  const loadingMore = networkStatus === NetworkStatus.fetchMore

  if (!connection) {
    if (error)
      return (
        <div role="alert" className="px-3 pb-3 text-sm">
          <p>Couldn't load these tasks.</p>
          <Button variant="link" className="h-auto p-0" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )
    return (
      <div role="status" aria-label={`Loading ${status.name}`} className="space-y-2 px-3 pb-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    )
  }

  return (
    <div className="flex min-h-24 flex-col gap-1 px-1.5 pb-2">
      {tasks.length === 0 ? (
        <p className="text-muted-foreground px-2 py-6 text-center text-sm">
          {search ? 'No matches' : 'Nothing here'}
        </p>
      ) : (
        <ul aria-label={`${status.name} tasks`} className="space-y-1">
          {tasks.map((task) => (
            <BoardCard key={task.id} task={task} status={status} />
          ))}
        </ul>
      )}
      {connection.pageInfo.hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          disabled={loadingMore}
          onClick={() =>
            void fetchMore({ variables: { after: connection.pageInfo.endCursor } }).catch((e) =>
              toast.error(`Couldn't load more tasks. ${friendlyErrorMessage(e)}`),
            )
          }
        >
          {loadingMore ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </div>
  )
}

const BoardCard = memo(function BoardCard({ task, status }: { task: Task; status: Status }) {
  // The card stays put (faded) while a copy follows the pointer
  // (DragOverlay), so columns can scroll without dragging it along.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: task.id,
    data: { task, status } satisfies DragData,
    disabled: task.id.startsWith('temp-'),
  })
  const rowProps = useMemo(
    () => ({
      ref: setNodeRef,
      className: cn('bg-background border shadow-xs', isDragging && 'opacity-40'),
    }),
    [setNodeRef, isDragging],
  )
  const handle = useMemo(
    () => (
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move "${task.title}" to another column`}
        className="text-muted-foreground hover:text-foreground -my-1 -ml-2 inline-flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded active:cursor-grabbing"
      >
        <GripVerticalIcon className="size-4" />
      </button>
    ),
    [setActivatorNodeRef, attributes, listeners, task.title],
  )

  return <TaskItem task={task} rowProps={rowProps} handle={handle} />
})

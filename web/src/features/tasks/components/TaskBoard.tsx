import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { ChevronsLeftRightIcon, GripVerticalIcon, Minimize2Icon } from 'lucide-react'
import { memo, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { SortMode } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { isCollapsed, setCollapsed, useCollapsed } from '../boardColumns'
import { useStaleWhileLoading } from '../staleWhileLoading'
import { columnKeyboard, type ColumnChoice, dropTarget } from '../boardKeyboard'
import { TaskCountsQuery, TasksQuery } from '../operations'
import { canMove, type Status, useStatuses } from '../statuses'
import { useTaskActions, type Task } from '../useTaskActions'
import { StatusDot } from './StatusDot'
import { TaskItem } from './TaskItem'
import { PAGE_SIZE } from './TaskList'

// Only the task: its status is looked up when needed, so a change to the
// statuses mid-drag (another tab) is taken into account.
type DragData = { task: Task }

const titleOf = (active: { data: { current?: unknown } }) =>
  (active.data.current as DragData).task.title

function announcements(name: (id: string | number) => string): Announcements {
  return {
    onDragStart: ({ active }) => `Picked up "${titleOf(active)}".`,
    onDragOver: ({ active, over }) =>
      over ? `"${titleOf(active)}" is over ${name(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `"${titleOf(active)}" moved to ${name(over.id)}.`
        : `"${titleOf(active)}" dropped where it was.`,
    onDragCancel: ({ active }) => `Move cancelled. "${titleOf(active)}" is back in place.`,
  }
}

// After a drop, focus follows the card to its new column: its handle once
// it renders there, or the column's Expand button when it's collapsed.
function focusAfterDrop(taskId: string, statusId: string) {
  const column = `[data-column="${CSS.escape(statusId)}"]`
  let tries = 0
  const attempt = () => {
    // Inside the target column only: until the move renders, the old
    // handle is still in the column the card left.
    const target =
      document.querySelector<HTMLElement>(`${column} [data-drag-handle="${CSS.escape(taskId)}"]`) ??
      document.querySelector<HTMLElement>(`${column} [data-expand]`)
    if (target) target.focus()
    else if (tries++ < 40) setTimeout(attempt, 25)
  }
  // After dnd-kit's own focus restore, which aims at the card's old place.
  setTimeout(attempt, 0)
}

// The board: a column per status, in the user's order. Drag a card by its
// handle into another column to move it there; columns the transitions
// don't allow dim and refuse the drop. With the keyboard: focus a handle,
// Space, Left/Right, Space. The status menu on every card does the same
// without dragging (and is the easier way on touch screens).
export function TaskBoard({ search, sort }: { search: string; sort: SortMode }) {
  const book = useStatuses()
  const { changeStatus } = useTaskActions()
  const [dragged, setDragged] = useState<Task | null>(null)
  const choice = useRef<ColumnChoice>({ current: null }).current
  const keyboard = useMemo(() => columnKeyboard(choice), [choice])
  const collision = useMemo(() => dropTarget(choice), [choice])
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboard }),
  )
  // One counts query for the board, not one per column.
  const { data: countsData } = useQuery(TaskCountsQuery, { variables: { search: search || null } })
  const counts = useMemo(
    () => new Map(countsData?.statusCounts.map((c) => [c.statusId, c.count]) ?? []),
    [countsData],
  )
  // While dragging, the card's status as it is now.
  const from = dragged ? book.byId.get(dragged.status.id) : undefined

  const end = () => {
    choice.current = null
    setDragged(null)
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    end()
    const { task } = active.data.current as DragData
    const current = book.byId.get(task.status.id)
    const target = over && book.byId.get(String(over.id))
    if (!target || target.id === task.status.id) return
    if (!canMove(current, target)) {
      toast.error(`A task in ${current?.name ?? 'this status'} can't move to ${target.name}.`, {
        description: 'Allowed moves are set in Manage statuses.',
      })
      return
    }
    void changeStatus(task, target)
    focusAfterDrop(task.id, target.id)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={({ active }: DragStartEvent) => {
        choice.current = null
        setDragged((active.data.current as DragData).task)
      }}
      onDragCancel={end}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements: announcements((id) => {
          const status = book.byId.get(String(id))
          if (!status) return 'a column'
          return isCollapsed(status.id, status.kind === 'DONE')
            ? `${status.name} (collapsed)`
            : status.name
        }),
        screenReaderInstructions: {
          draggable:
            'To move this task to another status, press Space, choose a column with the left and right arrow keys, then press Space again. Escape cancels.',
        },
      }}
    >
      <div
        role="region"
        aria-label="Board"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 sm:snap-none"
      >
        {book.statuses.map((status) => (
          <BoardColumn
            key={status.id}
            status={status}
            search={search}
            sort={sort}
            count={counts.get(status.id)}
            dragging={!!dragged}
            // While dragging: may the card go here? Its own column isn't a target.
            allowed={!dragged || (!!from && from.id !== status.id && canMove(from, status))}
            origin={from?.id === status.id}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="bg-background w-72 rounded-lg border px-3 py-2.5 text-sm shadow-lg">
            {dragged.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

type ColumnProps = {
  status: Status
  search: string
  sort: SortMode
  count?: number
  dragging: boolean
  allowed: boolean
  origin: boolean
}

// Memoized: during a drag only columns whose props change re-render, and
// their task lists (memoized too) don't.
const BoardColumn = memo(function BoardColumn({
  status,
  search,
  sort,
  count,
  dragging,
  allowed,
  origin,
}: ColumnProps) {
  const collapsed = useCollapsed(status.id, status.kind === 'DONE')
  // Refused columns stay drop targets (dimmed, no highlight), so a drop
  // there can say why it was refused instead of silently snapping back.
  const { setNodeRef, isOver } = useDroppable({ id: status.id, data: { allowed } })

  const frame = cn(
    'bg-muted/50 flex shrink-0 snap-start flex-col rounded-lg border transition-[opacity,box-shadow]',
    dragging && !allowed && !origin && 'opacity-40',
    isOver && allowed && 'ring-primary ring-2',
  )
  const countBadge = count !== undefined && (
    <span
      className="text-muted-foreground text-xs tabular-nums"
      data-test={`column-count-${status.name}`}
    >
      {count}
    </span>
  )

  if (collapsed) {
    // A narrow bar: still a drop target, so a card can be dropped on Done.
    return (
      <section
        ref={setNodeRef}
        aria-label={status.name}
        data-test="board-column"
        data-column={status.id}
        className={cn(frame, 'w-12 items-center py-3')}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Expand ${status.name}`}
          aria-expanded={false}
          data-expand
          onClick={() => setCollapsed(status.id, false)}
        >
          <ChevronsLeftRightIcon />
        </Button>
        {/* Only the name runs vertically: writing-mode on the whole stack
            would turn its column sideways and push the dot and count out. */}
        <div className="mt-3 flex flex-col items-center gap-2 text-sm font-medium">
          <StatusDot status={status} />
          <span className="[writing-mode:vertical-rl]">{status.name}</span>
          {countBadge}
        </div>
      </section>
    )
  }

  return (
    <section
      ref={setNodeRef}
      aria-label={status.name}
      data-test="board-column"
      data-column={status.id}
      className={cn(frame, 'w-[85vw] max-w-80 sm:w-72')}
    >
      <header className="flex items-center gap-2 px-3 pt-3 pb-2">
        <StatusDot status={status} />
        <h2 className="text-sm font-medium">{status.name}</h2>
        {countBadge}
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
})

// The same cached list the status's filter tab shows, so every cache rule
// and live update applies to the board as well.
const ColumnTasks = memo(function ColumnTasks({
  status,
  search,
  sort,
}: {
  status: Status
  search: string
  sort: SortMode
}) {
  const variables = { statusId: status.id, search: search || null, sort, first: PAGE_SIZE }
  const {
    data: fresh,
    error,
    networkStatus,
    fetchMore,
    refetch,
  } = useQuery(TasksQuery, {
    variables,
    notifyOnNetworkStatusChange: true,
  })
  // A new search keeps the column's cards (dimmed, inert) until it loads,
  // so columns don't collapse to skeletons and the board doesn't jump.
  const { data, stale } = useStaleWhileLoading(fresh, error, variables)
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
    <div
      aria-busy={stale || undefined}
      inert={stale}
      className={cn('flex min-h-24 flex-col gap-1 px-1.5 pb-2', stale && 'opacity-60')}
    >
      {tasks.length === 0 ? (
        <p className="text-muted-foreground px-2 py-6 text-center text-sm">
          {search ? 'No matches' : 'Nothing here'}
        </p>
      ) : (
        <ul aria-label={`${status.name} tasks`} className="space-y-1">
          {tasks.map((task) => (
            <BoardCard key={task.id} task={task} />
          ))}
        </ul>
      )}
      {connection.pageInfo.hasNextPage && !stale && (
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
})

const BoardCard = memo(function BoardCard({ task }: { task: Task }) {
  // The card stays put (faded) while a copy follows the pointer
  // (DragOverlay), so columns can scroll without dragging it along.
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({
    id: task.id,
    data: { task } satisfies DragData,
    disabled: task.id.startsWith('temp-'),
  })
  const rowProps = useMemo(
    () => ({
      ref: setNodeRef,
      className: cn(isDragging && 'opacity-40'),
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
        data-drag-handle={task.id}
        className="touch-hit-y text-muted-foreground/60 hover:text-foreground hover:bg-muted -mt-1 -mr-1.5 inline-flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded active:cursor-grabbing"
      >
        <GripVerticalIcon className="size-4" />
      </button>
    ),
    [setActivatorNodeRef, attributes, listeners, task.title],
  )

  return <TaskItem task={task} rowProps={rowProps} handle={handle} variant="board" />
})

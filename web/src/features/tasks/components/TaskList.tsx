import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { SortMode } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { LIST_ROW } from '../listRow'
import { TasksQuery } from '../operations'
import { useStaleWhileLoading } from '../staleWhileLoading'
import { SortableTaskList } from './SortableTaskList'
import { TaskItem } from './TaskItem'

export const PAGE_SIZE = 25

type Props = { statusId: string | null; statusName?: string; search: string; sort: SortMode }

function EmptyState({ statusName, search }: { statusName?: string; search: string }) {
  const [title, hint] = search
    ? [`No tasks match “${search}”`, 'Try a different word, or clear the search.']
    : statusName
      ? [`Nothing in ${statusName}`, 'Move a task here and it will show up.']
      : ['No tasks yet', 'Add your first task above.']
  return (
    <div role="status" className="rounded-lg border border-dashed px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      <p className="text-muted-foreground mt-1 text-sm">{hint}</p>
    </div>
  )
}

function LoadingRows() {
  return (
    <ul aria-hidden className="divide-y border-y">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className={cn('flex items-start gap-3 overflow-hidden px-3 py-2.5', LIST_ROW)}>
          <Skeleton className="size-4 rounded-sm" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-24" />
          </div>
        </li>
      ))}
    </ul>
  )
}

// Infinite scroll: a sentinel below the list loads the next page as it
// comes into view. The "Load more" button stays as a keyboard/screen-reader
// friendly fallback (and for environments without IntersectionObserver).
export function TaskList({ statusId, statusName, search, sort }: Props) {
  const variables = { statusId, search: search || null, sort, first: PAGE_SIZE }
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
  // Another filter/search/sort loading: the last list stays, dimmed and inert.
  const { data, stale } = useStaleWhileLoading(fresh, error, variables)
  const sentinel = useRef<HTMLDivElement>(null)

  const connection = data?.tasks
  // Relay connections allow null edges/nodes in the schema; the API never sends them.
  const tasks = connection?.edges?.flatMap((edge) => (edge?.node ? [edge.node] : [])) ?? []
  const loadingMore = networkStatus === NetworkStatus.fetchMore
  const hasMore = !!connection?.pageInfo.hasNextPage
  const endCursor = connection?.pageInfo.endCursor

  // No page loads mid-drag: the list would change under the pointer.
  const dragging = useRef(false)
  const loadMore = () => {
    if (stale || loadingMore || !hasMore || dragging.current) return
    fetchMore({ variables: { after: endCursor } }).catch((e) =>
      toast.error(`Couldn't load more tasks. ${friendlyErrorMessage(e)}`),
    )
  }
  // The observer is created once per page; it always calls the latest loadMore.
  const loadMoreRef = useRef(loadMore)
  useLayoutEffect(() => {
    loadMoreRef.current = loadMore
  })

  useEffect(() => {
    const node = sentinel.current
    if (!node || !hasMore || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMoreRef.current()
      },
      { rootMargin: '200px' }, // start loading before the end is visible
    )
    observer.observe(node)
    return () => observer.disconnect()
    // `stale`: the sentinel is a new node after a stale period.
  }, [hasMore, endCursor, stale])

  if (!connection) {
    if (error) {
      return (
        <div role="alert" className="rounded-lg border px-6 py-10 text-center">
          <p className="font-medium">Couldn't load your tasks</p>
          <p className="text-muted-foreground mt-1 text-sm">{friendlyErrorMessage(error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      )
    }
    return (
      <div role="status" aria-label="Loading tasks">
        <LoadingRows />
      </div>
    )
  }

  // An empty previous result isn't worth keeping (an empty state for the
  // wrong filter): the skeleton shows instead.
  if (tasks.length === 0) {
    if (stale)
      return (
        <div role="status" aria-label="Loading tasks">
          <LoadingRows />
        </div>
      )
    return <EmptyState statusName={statusName} search={search} />
  }

  return (
    <div
      aria-busy={stale || undefined}
      inert={stale}
      className={stale ? 'opacity-60 transition-opacity' : undefined}
    >
      {stale && (
        <span role="status" className="sr-only">
          Loading tasks…
        </span>
      )}
      {sort === 'MANUAL' ? (
        <SortableTaskList
          tasks={tasks}
          onDraggingChange={(value) => {
            dragging.current = value
          }}
        />
      ) : (
        <ul aria-label="Tasks" className="divide-y border-y">
          {tasks.map((task) => (
            <TaskItem key={task.id} task={task} />
          ))}
        </ul>
      )}
      {hasMore && !stale && (
        <div ref={sentinel} aria-live="polite" className="flex justify-center pt-4">
          <Button variant="ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      )}
    </div>
  )
}

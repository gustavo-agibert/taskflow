import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { toast } from 'sonner'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { SortMode, TaskStatus } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { TasksQuery } from '../operations'
import { SortableTaskList } from './SortableTaskList'
import { TaskItem } from './TaskItem'

export const PAGE_SIZE = 25

type Props = { status: TaskStatus; search: string; sort: SortMode }

function EmptyState({ status, search }: { status: TaskStatus; search: string }) {
  const [title, hint] = search
    ? [`No tasks match “${search}”`, 'Try a different word, or clear the search.']
    : status === 'COMPLETED'
      ? ['Nothing completed yet', 'Tick a task off and it will show up here.']
      : status === 'PENDING'
        ? ['All caught up', 'There is nothing left to do. Enjoy it.']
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
    <ul aria-hidden className="space-y-1">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-start gap-3 px-3 py-2.5">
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
export function TaskList({ status, search, sort }: Props) {
  const { data, error, networkStatus, fetchMore, refetch } = useQuery(TasksQuery, {
    variables: { status, search: search || null, sort, first: PAGE_SIZE },
    notifyOnNetworkStatusChange: true,
  })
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
    if (loadingMore || !hasMore || dragging.current) return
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
  }, [hasMore, endCursor])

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

  if (tasks.length === 0) return <EmptyState status={status} search={search} />

  return (
    <div>
      {sort === 'MANUAL' ? (
        <SortableTaskList
          tasks={tasks}
          onDraggingChange={(value) => {
            dragging.current = value
          }}
        />
      ) : (
        <ul aria-label="Tasks" className="space-y-1">
          {tasks.map((task) => (
            <TaskItem key={task.id} task={task} />
          ))}
        </ul>
      )}
      {hasMore && (
        <div ref={sentinel} aria-live="polite" className="flex justify-center pt-4">
          <Button variant="ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      )}
    </div>
  )
}

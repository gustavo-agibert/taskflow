import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { TaskCountsQuery } from '../operations'
import type { StatusBook } from '../statuses'
import { StatusDot } from './StatusDot'

// One tab per status in the user's order, plus All. Links, not buttons:
// each filter is a URL. aria-current marks the active one. Scrolls
// sideways when there are more statuses than fit.
export function TaskFilters({
  current,
  search,
  book,
}: {
  current: string | null
  search: string
  book: StatusBook
}) {
  const { data } = useQuery(TaskCountsQuery, { variables: { search: search || null } })
  const counts = data && new Map(data.statusCounts.map((c) => [c.statusId, c.count]))
  const total = counts && [...counts.values()].reduce((sum, n) => sum + n, 0)

  const tabs = [
    { id: null, label: 'All', count: total, status: undefined },
    ...book.statuses.map((status) => ({
      id: status.id,
      label: status.name,
      count: counts?.get(status.id) ?? (counts ? 0 : undefined),
      status,
    })),
  ]

  return (
    <nav aria-label="Filter tasks" className="max-w-full min-w-0 overflow-x-auto">
      <ul className="bg-muted inline-flex rounded-lg p-1">
        {tabs.map(({ id, label, count, status }) => {
          const params = new URLSearchParams()
          if (id) params.set('status', id)
          if (search) params.set('q', search)
          const active = id === current
          return (
            <li key={id ?? 'all'}>
              <Link
                to={{ search: params.toString() }}
                aria-current={active ? 'page' : undefined}
                data-test={`filter-${status ? status.name : 'all'}`}
                className={cn(
                  'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                  active ? 'bg-background shadow-sm' : 'text-foreground/80 hover:text-foreground', // muted-foreground on bg-muted fails AA contrast
                )}
              >
                {status && <StatusDot status={status} />}
                {label}
                {count !== undefined && (
                  <span
                    className="text-muted-foreground text-xs tabular-nums"
                    data-test={`count-${status ? status.name : 'all'}`}
                  >
                    {count}
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

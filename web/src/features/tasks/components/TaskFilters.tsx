import { useQuery } from '@apollo/client/react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { TaskCountsQuery } from '../operations'
import type { StatusParam } from '../useListParams'

const FILTERS: { value: StatusParam; label: string; count: 'total' | 'pending' | 'completed' }[] = [
  { value: 'all', label: 'All', count: 'total' },
  { value: 'pending', label: 'Pending', count: 'pending' },
  { value: 'completed', label: 'Completed', count: 'completed' },
]

// Links, not buttons: each filter is a URL. aria-current marks the active one.
export function TaskFilters({ current, search }: { current: StatusParam; search: string }) {
  const { data } = useQuery(TaskCountsQuery, { variables: { search: search || null } })
  const counts = data?.taskCounts

  return (
    <nav aria-label="Filter tasks">
      <ul className="bg-muted inline-flex rounded-lg p-1">
        {FILTERS.map(({ value, label, count }) => {
          const params = new URLSearchParams()
          if (value !== 'all') params.set('status', value)
          if (search) params.set('q', search)
          const active = value === current
          return (
            <li key={value}>
              <Link
                to={{ search: params.toString() }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  active ? 'bg-background shadow-sm' : 'text-foreground/80 hover:text-foreground', // muted-foreground on bg-muted fails AA contrast
                )}
              >
                {label}
                {counts && (
                  <span
                    className="text-muted-foreground text-xs tabular-nums"
                    data-test={`count-${value}`}
                  >
                    {counts[count]}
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

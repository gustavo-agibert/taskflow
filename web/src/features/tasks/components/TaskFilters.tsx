import { useQuery } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'
import { TaskCountsQuery } from '../operations'
import type { StatusBook } from '../statuses'
import { StatusDot } from './StatusDot'

// One tab per status in the user's order, plus All. Links, not buttons:
// each filter is a URL. aria-current marks the active one. Scrolls
// sideways when there are more statuses than fit: no scrollbar, but the
// edge with more tabs beyond it fades out, and the active tab is kept in
// view.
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

  const strip = useRef<HTMLElement>(null)
  const edges = useOverflowEdges(strip)
  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>('[aria-current=page]')
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [current, book.statuses.length])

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
    <nav
      ref={strip}
      aria-label="Filter tasks"
      data-fade-left={edges.left || undefined}
      data-fade-right={edges.right || undefined}
      className={cn(
        'max-w-full min-w-0 scroll-px-8 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        '[--l:0px] [--r:0px] data-fade-left:[--l:2rem] data-fade-right:[--r:2rem]',
        '[mask-image:linear-gradient(to_right,transparent,black_var(--l),black_calc(100%-var(--r)),transparent)]',
      )}
    >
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

// Which edges of a sideways-scrolling strip have more content beyond them.
function useOverflowEdges(ref: React.RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const left = el.scrollLeft > 1
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setEdges((e) => (e.left === left && e.right === right ? e : { left, right }))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    // Tabs come and go with statuses and counts; the strip resizes with the page.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(el)
    if (el.firstElementChild) observer?.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [ref])
  return edges
}

import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import type { TaskStatus } from '@/gql/graphql'

const STATUSES = { all: 'ALL', pending: 'PENDING', completed: 'COMPLETED' } as const
export type StatusParam = keyof typeof STATUSES

// Filter and search live in the URL (/tasks?status=pending&q=milk), so a
// view can be bookmarked or shared and the back button works.
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('status')
  const statusParam: StatusParam =
    raw && Object.hasOwn(STATUSES, raw) ? (raw as StatusParam) : 'all'
  const search = params.get('q') ?? ''

  const update = useCallback(
    (changes: { status?: StatusParam; q?: string }) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (!value || (key === 'status' && value === 'all')) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        // Starting a search adds a history entry (Back returns to the
        // unfiltered list); further keystrokes refine it in place.
        { replace: 'q' in changes && params.has('q') && !!changes.q },
      ),
    [setParams, params],
  )
  // Stable identities, so the search debounce isn't reset by re-renders.
  const setStatus = useCallback((status: StatusParam) => update({ status }), [update])
  const setSearch = useCallback((q: string) => update({ q }), [update])

  return {
    statusParam,
    status: STATUSES[statusParam] as TaskStatus,
    search,
    setStatus,
    setSearch,
  }
}

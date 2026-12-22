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
  const statusParam: StatusParam = raw && raw in STATUSES ? (raw as StatusParam) : 'all'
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
        { replace: 'q' in changes }, // typing shouldn't flood the history
      ),
    [setParams],
  )

  return {
    statusParam,
    status: STATUSES[statusParam] as TaskStatus,
    search,
    setStatus: (status: StatusParam) => update({ status }),
    setSearch: (q: string) => update({ q }),
  }
}

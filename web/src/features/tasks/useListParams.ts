import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

// Filter and search live in the URL (/tasks?status=<status id>&q=milk), so
// a view can be bookmarked or shared and the back button works. No status
// means all of them; an id that isn't one of the user's (an old link, a
// deleted status) also shows all (see TasksPage).
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const statusId = params.get('status') || null
  // ?view=board shows the board; anything else, the list.
  const view: 'list' | 'board' = params.get('view') === 'board' ? 'board' : 'list'
  const search = params.get('q') ?? ''

  const update = useCallback(
    (changes: { status?: string | null; q?: string; view?: 'list' | 'board' }) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [key, value] of Object.entries(changes)) {
            if (!value || (key === 'view' && value === 'list')) next.delete(key)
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
  const setStatus = useCallback((status: string | null) => update({ status }), [update])
  const setSearch = useCallback((q: string) => update({ q }), [update])

  // The board shows every status, so it drops the status filter.
  const setView = useCallback(
    (next: 'list' | 'board') =>
      update({ view: next, ...(next === 'board' ? { status: null } : {}) }),
    [update],
  )

  return { statusId, search, view, setStatus, setSearch, setView }
}

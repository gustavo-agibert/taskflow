import type { ApolloCache, ObservableQuery, Reference } from '@apollo/client'
import type { SortMode } from '@/gql/graphql'

// Apollo keeps one `tasks` list per (statusId, search, sort) combination
// (see createCache). After a mutation, every cached list has to be brought
// in line. Where the right answer is known locally we patch the list, so the
// UI updates instantly (and optimistically). Where it isn't (e.g. where does
// a re-opened task land in a due-date-sorted list?) the list is dropped and
// refetched the next time it is shown, rather than guessing.

type ListKey = { statusId?: string | null; search?: string | null; sort?: SortMode | null }

export type TaskListChange =
  // A new or restored task, which the API puts at the top of these sorts.
  | { kind: 'added'; ref: Reference; statusId: string; topOf: ReadonlyArray<SortMode> }
  | { kind: 'removed'; id: string }
  // Moved to another status (the checkbox, the status menu, the board).
  | { kind: 'statusChanged'; id: string; statusId: string }
  // Fields that can change a task's place in a sorted or searched list.
  | { kind: 'edited'; id: string }
  // Manual reorder: placed right after `afterId` (null = top).
  | { kind: 'moved'; id: string; afterId: string | null }

export function parseListKey(storeFieldName: string): ListKey | null {
  const start = storeFieldName.indexOf(':')
  if (start === -1) return null
  try {
    return JSON.parse(storeFieldName.slice(start + 1)) as ListKey
  } catch {
    return null
  }
}

// A list of one status, or of all of them (no statusId).
const accepts = (key: ListKey, statusId: string) => !key.statusId || key.statusId === statusId

// Can editing a task (title, priority, due date) change its place under
// this sort? A Record, so a new SortMode fails to compile until decided.
// Mirrors Task::SORT_KEYS on the API.
const EDIT_MAY_MOVE: Record<SortMode, boolean> = {
  MANUAL: false, // position
  NEWEST: false, // created_at
  DUE_DATE: true,
  PRIORITY: true,
}

type Edge = { __typename?: string; cursor: string; node: Reference }
type Connection = { edges: Edge[]; pageInfo: unknown }

export function updateTaskLists(cache: ApolloCache, change: TaskListChange) {
  cache.modify({
    id: 'ROOT_QUERY',
    fields: {
      tasks(stored, { storeFieldName, readField, DELETE }) {
        const key = parseListKey(storeFieldName)
        const existing = stored as Connection | undefined // shape written by relayStylePagination
        if (!key || !existing?.edges) return stored

        const idOf = (edge: Edge) => readField<string>('id', edge.node)
        const without = (id: string) => ({
          ...existing,
          edges: existing.edges.filter((e) => idOf(e) !== id),
        })
        const contains = (id: string) => existing.edges.some((e) => idOf(e) === id)

        switch (change.kind) {
          case 'removed':
            return without(change.id)

          case 'edited':
            // The title may now (not) match a search, or the task may move.
            return key.search || (key.sort && EDIT_MAY_MOVE[key.sort]) ? DELETE : existing

          case 'statusChanged': {
            const belongs = accepts(key, change.statusId)
            if (contains(change.id)) return belongs ? existing : without(change.id)
            // Joins a status's list at a position only the server knows.
            return belongs ? DELETE : existing
          }

          case 'moved': {
            // Only the manual order changes; other sorts ignore position.
            if (key.sort !== 'MANUAL') return existing
            const from = existing.edges.findIndex((e) => idOf(e) === change.id)
            const rest = existing.edges.filter((_, i) => i !== from)
            const at =
              change.afterId === null ? 0 : rest.findIndex((e) => idOf(e) === change.afterId) + 1
            const anchorLoaded = change.afterId === null || at > 0
            // Only the server knows where the task lands when this list
            // doesn't hold both the task and its anchor (filtered out, or on
            // a page not loaded yet).
            if (from === -1 || !anchorLoaded)
              return from === -1 && !anchorLoaded ? existing : DELETE
            // The next page continues from the last loaded row's position.
            // The server renumbers only the rows between the old and new
            // spot, so that cursor stays valid unless the last row itself is
            // part of the move.
            const last = existing.edges.length - 1
            const hasNextPage = (existing.pageInfo as { hasNextPage?: boolean })?.hasNextPage
            if (hasNextPage && (from === last || at >= last)) return DELETE
            return {
              ...existing,
              edges: [...rest.slice(0, at), existing.edges[from], ...rest.slice(at)],
            }
          }

          case 'added': {
            if (!accepts(key, change.statusId)) return existing
            const id = readField<string>('id', change.ref)
            if (id && contains(id)) return existing
            const atTop = !key.search && key.sort != null && change.topOf.includes(key.sort)
            if (!atTop) return DELETE
            // Placeholder cursor: pagination only continues from
            // pageInfo.endCursor (forward-only keyset), never from this edge.
            return {
              ...existing,
              edges: [{ __typename: 'TaskEdge', cursor: '', node: change.ref }, ...existing.edges],
            }
          }
        }
      },
    },
  })
}

// For onQueryUpdated (mutations and live events): called for each on-screen
// query a cache update touched, and for refetchQueries.
// - Tab counts depend on server-side search matching, so they're refetched
//   (one cheap grouped query) rather than recomputed locally.
// - A list the update dropped (DELETE above) is refetched explicitly:
//   Apollo's own "refetch when data goes missing" backs off when the same
//   list goes missing twice in a row (e.g. delete, then undo).
// Returning undefined keeps the normal cache update; `false` would block
// it, leaving optimistic rows on screen.
export const refetchIfIncomplete = (query: ObservableQuery, diff: { complete?: boolean }) =>
  query.queryName === 'TaskCounts' || !diff.complete ? query.refetch() : undefined

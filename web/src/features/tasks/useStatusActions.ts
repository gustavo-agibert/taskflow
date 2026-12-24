import type { ApolloClient } from '@apollo/client'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { useCallback } from 'react'
import type { StatusColor, StatusKind } from '@/gql/graphql'
import {
  CreateStatusMutation,
  DeleteStatusMutation,
  ReorderStatusesMutation,
  SetStatusTransitionsMutation,
  StatusesQuery,
  TaskCountsQuery,
  TasksQuery,
  UpdateStatusMutation,
} from './operations'
import type { Status } from './statuses'

type UserError = { path?: string[] | null; message: string }
type Payload = { statuses?: Status[] | null; errors: UserError[] }
export type StatusResult = { errors: UserError[] }

// The list as this tab sees it now, pending (optimistic) changes included,
// so quick successive clicks build on each other instead of on the list
// they were rendered with.
const currentStatuses = (client: ApolloClient) =>
  client.readQuery({ query: StatusesQuery }, true)?.statuses ?? []

const writeStatuses = (cache: ApolloClient['cache'], statuses: Status[] | null | undefined) => {
  if (statuses) cache.writeQuery({ query: StatusesQuery, data: { statuses } })
}

// Every status mutation returns the whole list: it replaces the cached one
// (in the optimistic layer first where the result is predictable: reorder
// and the transitions grid). A kind change or a delete also moves or
// (un)completes tasks on the server, so then tasks and counts are reloaded.
export function useStatusActions() {
  const client = useApolloClient()
  const update = {
    update: (cache: ApolloClient['cache'], { data }: { data?: unknown }) => {
      const payload = Object.values((data ?? {}) as Record<string, Payload>)[0]
      if (payload && !payload.errors.length) writeStatuses(cache, payload.statuses)
    },
  }
  const [create] = useMutation(CreateStatusMutation, update)
  const [change] = useMutation(UpdateStatusMutation, update)
  const [reorder] = useMutation(ReorderStatusesMutation, update)
  const [remove] = useMutation(DeleteStatusMutation, update)
  const [setTransitions] = useMutation(SetStatusTransitionsMutation, update)

  const settle = useCallback(
    async (run: Promise<{ data?: unknown }>, { tasksChanged = false } = {}) => {
      const { data } = await run
      const payload = Object.values((data ?? {}) as Record<string, Payload>)[0]
      if (!payload) return { errors: [{ message: 'Something went wrong' }] }
      if (!payload.errors.length && tasksChanged) refreshTasks(client)
      return payload
    },
    [client],
  )

  return {
    createStatus: useCallback(
      (name: string, kind: StatusKind, color: StatusColor) =>
        settle(create({ variables: { name, kind, color } })),
      [create, settle],
    ),
    updateStatus: useCallback(
      (
        status: Status,
        changes: { name?: string; color?: StatusColor; kind?: StatusKind; isDefault?: boolean },
      ) =>
        settle(change({ variables: { id: status.id, ...changes } }), {
          tasksChanged: changes.kind !== undefined && changes.kind !== status.kind,
        }),
      [change, settle],
    ),
    // Swaps a status with its neighbour, from the list as it is now.
    moveStatus: useCallback(
      (statusId: string, by: -1 | 1) => {
        const statuses = [...currentStatuses(client)]
        const from = statuses.findIndex((s) => s.id === statusId)
        const to = from + by
        if (from === -1 || to < 0 || to >= statuses.length) return Promise.resolve({ errors: [] })
        ;[statuses[from], statuses[to]] = [statuses[to], statuses[from]]
        const reordered = statuses.map((s, position) => ({ ...s, position }))
        return settle(
          reorder({
            variables: { ids: reordered.map((s) => s.id) },
            optimisticResponse: {
              reorderStatuses: {
                __typename: 'ReorderStatusesPayload',
                statuses: reordered,
                errors: [],
              },
            },
          }),
        )
      },
      [client, reorder, settle],
    ),
    deleteStatus: useCallback(
      (status: Status, moveTasksTo?: string) =>
        settle(remove({ variables: { id: status.id, moveTasksTo } }), { tasksChanged: true }),
      [remove, settle],
    ),
    // Allows or forbids one move, from the list as it is now.
    setTransition: useCallback(
      (fromId: string, toId: string, allowed: boolean) => {
        const statuses = currentStatuses(client)
        const from = statuses.find((s) => s.id === fromId)
        if (!from) return Promise.resolve({ errors: [] })
        const ids = from.nextStatuses.map((n) => n.id).filter((id) => id !== toId)
        const toStatusIds = allowed ? [...ids, toId] : ids
        const order = new Map(statuses.map((s) => [s.id, s.position]))
        const nextStatuses = toStatusIds
          .map((id) => ({ __typename: 'Status' as const, id }))
          .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
        return settle(
          setTransitions({
            variables: { id: fromId, toStatusIds },
            optimisticResponse: {
              setStatusTransitions: {
                __typename: 'SetStatusTransitionsPayload',
                statuses: statuses.map((s) => (s.id === fromId ? { ...s, nextStatuses } : s)),
                errors: [],
              },
            },
          }),
        )
      },
      [client, setTransitions, settle],
    ),
  }
}

// Tasks moved or changed completion on the server, in ways no local rule
// can follow: drop every cached list and reload the tasks and counts on
// screen, once (not the statuses: the caller has just written the newer
// list).
export function refreshTasks(client: ApolloClient) {
  client.cache.evict({ id: 'ROOT_QUERY', fieldName: 'tasks' })
  client.cache.gc()
  void client.refetchQueries({ include: [TasksQuery, TaskCountsQuery] })
}

// Whether a new status list moves or (un)completes tasks compared with the
// old one: a status went away (its tasks moved) or changed kind.
export function tasksAffected(before: Status[], after: Status[]) {
  const kinds = new Map(after.map((s) => [s.id, s.kind]))
  return before.some((s) => kinds.get(s.id) !== s.kind)
}

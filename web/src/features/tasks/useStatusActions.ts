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

type Payload = { statuses?: Status[] | null; errors: { path?: string[] | null; message: string }[] }

// Every status mutation returns the whole list: it replaces the cached one.
// Some also move or (un)complete tasks on the server (a kind change, a
// delete), so then every task list is dropped and the visible one refetched.
export function useStatusActions() {
  const client = useApolloClient()
  const options = { refetchQueries: [TaskCountsQuery] }
  const [create] = useMutation(CreateStatusMutation, options)
  const [update] = useMutation(UpdateStatusMutation, options)
  const [reorder] = useMutation(ReorderStatusesMutation)
  const [remove] = useMutation(DeleteStatusMutation, options)
  const [setTransitions] = useMutation(SetStatusTransitionsMutation)

  const settle = useCallback(
    async (run: Promise<{ data?: unknown }>, field: string, { tasksChanged = false } = {}) => {
      const { data } = await run
      const payload = (data as Record<string, Payload> | undefined)?.[field]
      if (!payload) return { errors: [{ message: 'Something went wrong' }] }
      if (!payload.errors.length) {
        if (payload.statuses)
          client.cache.writeQuery({ query: StatusesQuery, data: { statuses: payload.statuses } })
        if (tasksChanged) refreshTasks(client)
      }
      return payload
    },
    [client],
  )

  return {
    createStatus: useCallback(
      (name: string, kind: StatusKind, color: StatusColor) =>
        settle(create({ variables: { name, kind, color } }), 'createStatus'),
      [create, settle],
    ),
    updateStatus: useCallback(
      (
        status: Status,
        changes: { name?: string; color?: StatusColor; kind?: StatusKind; isDefault?: boolean },
      ) =>
        settle(update({ variables: { id: status.id, ...changes } }), 'updateStatus', {
          tasksChanged: changes.kind !== undefined && changes.kind !== status.kind,
        }),
      [update, settle],
    ),
    reorderStatuses: useCallback(
      (ids: string[]) => settle(reorder({ variables: { ids } }), 'reorderStatuses'),
      [reorder, settle],
    ),
    deleteStatus: useCallback(
      (status: Status, moveTasksTo?: string) =>
        settle(remove({ variables: { id: status.id, moveTasksTo } }), 'deleteStatus', {
          tasksChanged: true,
        }),
      [remove, settle],
    ),
    setStatusTransitions: useCallback(
      (status: Status, toStatusIds: string[]) =>
        settle(
          setTransitions({ variables: { id: status.id, toStatusIds } }),
          'setStatusTransitions',
        ),
      [setTransitions, settle],
    ),
  }
}

// Tasks moved or changed completion on the server, in ways no local rule
// can follow: drop every cached list and refetch the tasks and counts on
// screen (not the statuses: the caller has just written the newer list).
export function refreshTasks(client: ReturnType<typeof useApolloClient>) {
  client.cache.evict({ id: 'ROOT_QUERY', fieldName: 'tasks' })
  client.cache.gc()
  void client.refetchQueries({ include: [TasksQuery, TaskCountsQuery] })
}

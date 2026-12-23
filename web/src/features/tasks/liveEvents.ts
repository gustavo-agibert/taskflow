import type { Reference } from '@apollo/client'
import type { TaskEventsSubscription } from '@/gql/graphql'
import type { TaskListChange } from './cache'

type TaskEvent = TaskEventsSubscription['taskEvents']

// A change made in another tab or device, in the terms of the same cache
// rules the app's own actions use (see updateTaskLists). Every rule is
// idempotent, so this tab's own changes echoing back are harmless.
export function changesForEvent(event: TaskEvent, ref: Reference): TaskListChange[] {
  const { task } = event
  const statusId = task.status.id
  switch (event.kind) {
    case 'CREATED':
      return [{ kind: 'added', ref, statusId, topOf: ['MANUAL', 'NEWEST'] }]
    case 'RESTORED':
      // Keeps its creation date, so only manual order puts it on top.
      return [{ kind: 'added', ref, statusId, topOf: ['MANUAL'] }]
    case 'UPDATED':
      // An edit, or a move between two statuses of the same kind: the
      // event doesn't say which, so both rules apply.
      return [
        { kind: 'statusChanged', id: task.id, statusId },
        { kind: 'edited', id: task.id },
      ]
    case 'COMPLETED':
    case 'REOPENED':
      return [{ kind: 'statusChanged', id: task.id, statusId }]
    case 'DELETED':
      return [{ kind: 'removed', id: task.id }]
    case 'MOVED':
      return [{ kind: 'moved', id: task.id, afterId: event.afterId ?? null }]
  }
}

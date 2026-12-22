import type { Reference } from '@apollo/client'
import type { TaskEventsSubscription } from '@/gql/graphql'
import type { TaskListChange } from './cache'

type TaskEvent = TaskEventsSubscription['taskEvents']

// A change made in another tab or device, in the terms of the same cache
// rules the app's own actions use (see updateTaskLists). Every rule is
// idempotent, so this tab's own changes echoing back are harmless.
export function changeForEvent(event: TaskEvent, ref: Reference): TaskListChange {
  const { task } = event
  switch (event.kind) {
    case 'CREATED':
      return { kind: 'added', ref, completed: task.completed, topOf: ['MANUAL', 'NEWEST'] }
    case 'RESTORED':
      // Keeps its creation date, so only manual order puts it on top.
      return { kind: 'added', ref, completed: task.completed, topOf: ['MANUAL'] }
    case 'UPDATED':
      return { kind: 'edited', id: task.id }
    case 'COMPLETED':
    case 'REOPENED':
      return { kind: 'statusChanged', id: task.id, completed: task.completed }
    case 'DELETED':
      return { kind: 'removed', id: task.id }
    case 'MOVED':
      return { kind: 'moved', id: task.id, afterId: event.afterId ?? null }
  }
}

import type { ObservableQuery } from '@apollo/client'
import { useMutation } from '@apollo/client/react'
import { useCallback } from 'react'
import { toast } from 'sonner'
import type { TaskFieldsFragment, TaskPriority } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { updateTaskLists } from './cache'
import { todayIso } from './dates'
import {
  CompleteTaskMutation,
  CreateTaskMutation,
  DeleteTaskMutation,
  MoveTaskMutation,
  ReopenTaskMutation,
  RestoreTaskMutation,
  TaskCountsQuery,
  UpdateTaskMutation,
} from './operations'

export type Task = TaskFieldsFragment
export type TaskInput = {
  title: string
  description?: string | null
  priority?: TaskPriority
  dueOn?: string | null
}

const sync = {
  // Tab counts depend on server-side search matching, so they're refetched
  // (one cheap grouped query) rather than recomputed locally.
  refetchQueries: [TaskCountsQuery],
  // Called for each on-screen query the mutation touched (and for
  // refetchQueries). A list the cache update dropped (see updateTaskLists)
  // is refetched explicitly: Apollo's own "refetch when data goes missing"
  // backs off when the same list goes missing twice in a row (e.g. delete,
  // then undo). Returning undefined keeps the normal cache update; `false`
  // would block it, leaving the optimistic row on screen.
  onQueryUpdated: (query: ObservableQuery, diff: { complete?: boolean }) =>
    query.queryName === 'TaskCounts' || !diff.complete ? query.refetch() : undefined,
}

const isOverdue = (dueOn: string | null | undefined, completed: boolean) =>
  !completed && !!dueOn && dueOn < todayIso()

const asTask = (task: Omit<TaskFieldsFragment, '__typename'>): TaskFieldsFragment => ({
  ...task,
  __typename: 'Task',
})

// Every action is optimistic: the UI changes immediately, and Apollo rolls
// the optimistic layer back on its own if the request fails, so a failure
// only needs a message.
export function useTaskActions() {
  const [complete] = useMutation(CompleteTaskMutation, sync)
  const [reopen] = useMutation(ReopenTaskMutation, sync)
  const [remove] = useMutation(DeleteTaskMutation, sync)
  const [restore] = useMutation(RestoreTaskMutation, sync)
  const [create] = useMutation(CreateTaskMutation, sync)
  const [update] = useMutation(UpdateTaskMutation, sync)
  const [move] = useMutation(MoveTaskMutation)

  const fail = useCallback(
    (what: string) => (error: unknown) => {
      toast.error(`Couldn't ${what}. ${friendlyErrorMessage(error)}`)
    },
    [],
  )

  const setCompleted = useCallback(
    (task: Task, completed: boolean) => {
      const optimistic = asTask({
        ...task,
        completed,
        completedAt: completed ? new Date().toISOString() : null,
        overdue: isOverdue(task.dueOn, completed),
      })
      const options = {
        variables: { id: task.id },
        update: (cache: Parameters<typeof updateTaskLists>[0]) =>
          updateTaskLists(cache, { kind: 'statusChanged', id: task.id, completed }),
      }
      const run = completed
        ? complete({
            ...options,
            optimisticResponse: {
              completeTask: { __typename: 'CompleteTaskPayload', task: optimistic, errors: [] },
            },
          })
        : reopen({
            ...options,
            optimisticResponse: {
              reopenTask: { __typename: 'ReopenTaskPayload', task: optimistic, errors: [] },
            },
          })
      return run.catch(fail(completed ? 'complete the task' : 'reopen the task'))
    },
    [complete, reopen, fail],
  )

  const restoreTask = useCallback(
    (task: Task) =>
      restore({
        variables: { id: task.id },
        optimisticResponse: {
          restoreTask: { __typename: 'RestoreTaskPayload', task: asTask(task), errors: [] },
        },
        update(cache, { data }) {
          const restored = data?.restoreTask?.task
          const ref = restored && cache.identify(restored)
          if (!restored || !ref) return
          updateTaskLists(cache, {
            kind: 'added',
            ref: { __ref: ref },
            completed: restored.completed,
            topOf: ['MANUAL'], // restored tasks keep their creation date
          })
        },
      }).catch(fail('restore the task')),
    [restore, fail],
  )

  const deleteTask = useCallback(
    (task: Task) =>
      remove({
        variables: { id: task.id },
        optimisticResponse: {
          deleteTask: {
            __typename: 'DeleteTaskPayload',
            task: { __typename: 'Task', id: task.id },
            errors: [],
          },
        },
        update: (cache) => updateTaskLists(cache, { kind: 'removed', id: task.id }),
      })
        .then(() => {
          // Soft delete on the server is what makes Undo possible.
          let undone = false
          toast('Task deleted', {
            description: task.title,
            action: {
              label: 'Undo',
              onClick: () => {
                if (undone) return // one restore, however fast the clicks
                undone = true
                void restoreTask(task)
              },
            },
          })
        })
        .catch(fail('delete the task')),
    [remove, restoreTask, fail],
  )

  // Create and update return the payload so forms can map errors-as-data
  // onto fields (see submitMutation).
  const createTask = useCallback(
    async (input: TaskInput) => {
      const now = new Date().toISOString()
      const { data } = await create({
        variables: input,
        optimisticResponse: {
          createTask: {
            __typename: 'CreateTaskPayload',
            task: asTask({
              id: `temp-${crypto.randomUUID()}`,
              title: input.title.trim(),
              description: input.description || null,
              priority: input.priority ?? 'MEDIUM',
              dueOn: input.dueOn ?? null,
              completed: false,
              completedAt: null,
              overdue: isOverdue(input.dueOn, false),
              position: Number.MIN_SAFE_INTEGER,
              createdAt: now,
            }),
            errors: [],
          },
        },
        update(cache, { data }) {
          const created = data?.createTask?.task
          const ref = created && cache.identify(created)
          if (!created || !ref) return
          updateTaskLists(cache, {
            kind: 'added',
            ref: { __ref: ref },
            completed: false,
            topOf: ['MANUAL', 'NEWEST'],
          })
        },
      })
      return data?.createTask
    },
    [create],
  )

  const updateTask = useCallback(
    async (task: Task, input: TaskInput) => {
      const { data } = await update({
        variables: { id: task.id, ...input },
        optimisticResponse: {
          updateTask: {
            __typename: 'UpdateTaskPayload',
            task: asTask({
              ...task,
              // Only fields actually sent; undefined would blank them out.
              ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)),
              description:
                input.description === undefined ? task.description : input.description || null,
              // An explicit null clears the date (and with it, "overdue").
              overdue: isOverdue(
                input.dueOn !== undefined ? input.dueOn : task.dueOn,
                task.completed,
              ),
            }),
            errors: [],
          },
        },
        update: (cache, { data }) => {
          if (data?.updateTask?.task) updateTaskLists(cache, { kind: 'edited', id: task.id })
        },
      })
      return data?.updateTask
    },
    [update],
  )

  // Manual reorder. Optimistic: every cached manual list is reordered now;
  // the response then brings the renumbered positions.
  const moveTask = useCallback(
    (task: Task, afterId: string | null) =>
      move({
        variables: { id: task.id, afterId },
        optimisticResponse: {
          moveTask: {
            __typename: 'MoveTaskPayload',
            // Positions are the server's to assign; the list order is
            // updated locally (see update below).
            movedTasks: [],
            errors: [],
          },
        },
        update(cache, { data }) {
          if (data?.moveTask?.errors.length) return
          updateTaskLists(cache, { kind: 'moved', id: task.id, afterId })
        },
      })
        .then(({ data }) => {
          // e.g. "Switch to manual sorting" if the preference changed elsewhere.
          const message = data?.moveTask?.errors[0]?.message
          if (message) toast.error(message)
        })
        .catch(fail('move the task')),
    [move, fail],
  )

  return { setCompleted, deleteTask, restoreTask, createTask, updateTask, moveTask }
}

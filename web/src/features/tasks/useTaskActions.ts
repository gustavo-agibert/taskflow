import { useMutation } from '@apollo/client/react'
import { useCallback } from 'react'
import { toast } from 'sonner'
import type { TaskFieldsFragment, TaskPriority } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { refetchIfIncomplete, updateTaskLists } from './cache'
import { todayIso } from './dates'
import type { Status } from './statuses'
import {
  ChangeTaskStatusMutation,
  CreateTaskMutation,
  DeleteTaskMutation,
  MoveTaskMutation,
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

const sync = { refetchQueries: [TaskCountsQuery], onQueryUpdated: refetchIfIncomplete }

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
  const [change] = useMutation(ChangeTaskStatusMutation, sync)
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

  // Moves a task to another status: the checkbox (to the default done
  // status and back), the status menu and the board all come here. The
  // server refuses a move its transitions don't allow; the optimistic
  // change is then rolled back and the reason shown.
  const changeStatus = useCallback(
    (task: Task, status: Status) => {
      if (status.id === task.status.id) return Promise.resolve()
      const completed = status.kind === 'DONE'
      const optimistic = asTask({
        ...task,
        status: { __typename: 'Status', id: status.id },
        completed,
        completedAt: completed ? (task.completedAt ?? new Date().toISOString()) : null,
        overdue: isOverdue(task.dueOn, completed),
      })
      return change({
        variables: { id: task.id, statusId: status.id },
        optimisticResponse: {
          changeTaskStatus: { __typename: 'ChangeTaskStatusPayload', task: optimistic, errors: [] },
        },
        update: (cache, { data }) => {
          if (data?.changeTaskStatus?.task)
            updateTaskLists(cache, { kind: 'statusChanged', id: task.id, statusId: status.id })
        },
      })
        .then(({ data }) => {
          const message = data?.changeTaskStatus?.errors[0]?.message
          // Rules can change in another tab: say where they're set.
          if (message)
            toast.error(
              `Couldn't move the task. ${/[.!?]$/.test(message) ? message : `${message}.`}`,
              {
                description: 'Allowed moves are set in Manage statuses.',
              },
            )
        })
        .catch(fail('move the task'))
    },
    [change, fail],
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
            statusId: restored.status.id,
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
  // statusId: where the task will start (the default open status), for the
  // optimistic row; the server decides anyway.
  const createTask = useCallback(
    async (input: TaskInput, statusId?: string) => {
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
              // Unknown only before the statuses load: then the row shows
              // no status until the server answers.
              status: { __typename: 'Status', id: statusId ?? 'pending-status' },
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
            statusId: created.status.id,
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

  return { changeStatus, deleteTask, restoreTask, createTask, updateTask, moveTask }
}

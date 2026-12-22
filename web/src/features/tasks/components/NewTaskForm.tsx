import { zodResolver } from '@hookform/resolvers/zod'
import { PlusIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { FormError } from '@/features/auth/FormField'
import { submitMutation } from '@/lib/form-errors'
import {
  PRIORITY_LABELS,
  TASK_FIELDS,
  taskSchema,
  toInput,
  type TaskFormValues,
} from '../taskSchema'
import { useTaskActions } from '../useTaskActions'

const EMPTY: TaskFormValues = { title: '', description: '', priority: 'MEDIUM', dueOn: '' }

export function NewTaskForm() {
  const { createTask } = useTaskActions()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<TaskFormValues>({ resolver: zodResolver(taskSchema), defaultValues: EMPTY })

  const onSubmit = handleSubmit(async (values) => {
    // Clear right away: the optimistic task is already in the list, so the
    // next one can be typed without waiting for the server.
    reset({ ...EMPTY, priority: values.priority })
    setFocus('title')
    const payload = await submitMutation(() => createTask(toInput(values)), setError, TASK_FIELDS)
    if (!payload) reset(values, { keepErrors: true }) // give the text back on failure
  })

  const titleError = errors.title?.message

  return (
    <form onSubmit={onSubmit} noValidate aria-label="New task" className="space-y-2">
      <FormError message={errors.root?.server?.message} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="new-task-title"
          aria-keyshortcuts="n"
          aria-label="New task title"
          placeholder="Add a task…"
          autoComplete="off"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? 'new-task-title-error' : undefined}
          className="flex-1"
          {...register('title')}
        />
        <div className="flex gap-2">
          <NativeSelect aria-label="Priority" {...register('priority')}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label} priority
              </option>
            ))}
          </NativeSelect>
          <Input type="date" aria-label="Due date" className="w-auto" {...register('dueOn')} />
          <Button type="submit">
            <PlusIcon aria-hidden />
            Add
          </Button>
        </div>
      </div>
      {titleError && (
        <p id="new-task-title-error" className="text-destructive text-sm">
          {titleError}
        </p>
      )}
    </form>
  )
}

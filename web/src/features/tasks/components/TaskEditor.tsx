import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { FormError, FormField } from '@/features/auth/FormField'
import { submitMutation } from '@/lib/form-errors'
import { useSingleFlight } from '@/lib/single-flight'
import {
  PRIORITY_LABELS,
  TASK_FIELDS,
  taskSchema,
  toInput,
  type TaskFormValues,
} from '../taskSchema'
import { useTaskActions, type Task } from '../useTaskActions'

// Inline editor that replaces a task row. Escape cancels.
export function TaskEditor({ task, onDone }: { task: Task; onDone: () => void }) {
  const { updateTask } = useTaskActions()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      dueOn: task.dueOn ?? '',
    },
  })

  const onSubmit = useSingleFlight(
    handleSubmit(async (values) => {
      const payload = await submitMutation(
        () => updateTask(task, toInput(values)),
        setError,
        TASK_FIELDS,
      )
      if (payload) onDone()
    }),
  )

  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onDone()
      }}
      noValidate
      aria-label={`Edit "${task.title}"`}
      className="bg-muted/40 space-y-3 rounded-lg border p-3"
    >
      <FormError message={errors.root?.server?.message} />
      <FormField label="Title" autoFocus error={errors.title?.message} {...register('title')} />
      <div className="space-y-2">
        <Label htmlFor={`description-${task.id}`}>Description</Label>
        <Textarea id={`description-${task.id}`} rows={3} {...register('description')} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor={`priority-${task.id}`}>Priority</Label>
          <NativeSelect id={`priority-${task.id}`} {...register('priority')}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <FormField label="Due date" type="date" className="w-auto" {...register('dueOn')} />
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            Save
          </Button>
        </div>
      </div>
    </form>
  )
}

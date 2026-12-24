import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDownIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { FormError } from '@/features/auth/FormField'
import { submitMutation } from '@/lib/form-errors'
import {
  PRIORITY_LABELS,
  TASK_FIELDS,
  taskSchema,
  toInput,
  type TaskFormValues,
} from '../taskSchema'
import { useStatuses } from '../statuses'
import { useTaskActions } from '../useTaskActions'

const EMPTY: TaskFormValues = { title: '', description: '', priority: 'MEDIUM', dueOn: '' }

export function NewTaskForm() {
  const { createTask } = useTaskActions()
  const { defaultOpen } = useStatuses()
  // Details stay tucked away so a quick add is still one line.
  const [showDetails, setShowDetails] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<TaskFormValues>({ resolver: zodResolver(taskSchema), defaultValues: EMPTY })

  const onSubmit = handleSubmit(async (values) => {
    // Clear right away: the optimistic task is already in the list, so the
    // next one can be typed without waiting for the server.
    reset(EMPTY)
    setShowDetails(false)
    setFocus('title')
    const payload = await submitMutation(
      () => createTask(toInput(values), defaultOpen?.id),
      setError,
      TASK_FIELDS,
    )
    if (!payload) {
      reset(values, { keepErrors: true }) // give the text back on failure
      if (values.description) setShowDetails(true)
    }
  })

  const titleError = errors.title?.message
  const descriptionError = errors.description?.message
  const description = register('description')

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label="New task"
      className="space-y-2"
      // A validation message is about this attempt: once focus leaves the
      // form (or Escape), it goes, rather than lingering over other work.
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) clearErrors()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') clearErrors()
      }}
    >
      <FormError message={errors.root?.server?.message} />
      {/* Phones: the title and Add on one row; priority and due date
          (labelled, full width) live under Details. From sm up: one row. */}
      <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:flex-row">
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
        <div
          className={cn(
            'col-span-2 order-last grid grid-cols-2 gap-2 sm:order-none sm:contents',
            !showDetails && 'max-sm:hidden',
          )}
        >
          <NativeSelect
            aria-label="Priority"
            className="w-full sm:w-auto"
            {...register('priority')}
          >
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label} priority
              </option>
            ))}
          </NativeSelect>
          <Input
            type="date"
            aria-label="Due date"
            className="w-full sm:w-auto"
            {...register('dueOn')}
          />
        </div>
        <div className="col-span-2 flex justify-between gap-2 max-sm:order-2 sm:contents">
          <Button
            type="button"
            variant="ghost"
            className="max-sm:-ml-2.5"
            aria-expanded={showDetails}
            aria-controls="new-task-description"
            onClick={() => {
              const next = !showDetails
              setShowDetails(next)
              if (next) requestAnimationFrame(() => setFocus('description'))
            }}
          >
            Details
            <ChevronDownIcon
              aria-hidden
              className={showDetails ? 'rotate-180 transition-transform' : 'transition-transform'}
            />
          </Button>
        </div>
        {/* Phones: next to the title, icon only (the text stays for screen readers). */}
        <Button type="submit" className="max-sm:order-1 max-sm:size-9">
          <PlusIcon aria-hidden />
          <span className="max-sm:sr-only">Add</span>
        </Button>
      </div>
      {showDetails && (
        <Textarea
          id="new-task-description"
          aria-label="New task description"
          placeholder="Add a description… (Ctrl+Enter to add the task)"
          rows={3}
          aria-invalid={descriptionError ? true : undefined}
          aria-describedby={descriptionError ? 'new-task-description-error' : undefined}
          {...description}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              void onSubmit()
            }
          }}
        />
      )}
      {descriptionError && (
        <p id="new-task-description-error" className="text-destructive text-sm">
          {descriptionError}
        </p>
      )}
      {titleError && (
        <p id="new-task-title-error" className="text-destructive text-sm">
          {titleError}
        </p>
      )}
    </form>
  )
}

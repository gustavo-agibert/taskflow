import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDownIcon, PlusIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useMediaQuery, WIDE } from '@/lib/media'
import { FormError } from '@/features/auth/FormField'
import { submitMutation } from '@/lib/form-errors'
import {
  PRIORITY_LABELS,
  TASK_FIELDS,
  taskSchema,
  toInput,
  type TaskFormValues,
} from '../taskSchema'
import { dueLabel } from '../dates'
import { useStatuses } from '../statuses'
import { useTaskActions } from '../useTaskActions'

const EMPTY: TaskFormValues = { title: '', description: '', priority: 'MEDIUM', dueOn: '' }
const FIELDS = ['title', 'description', 'priority', 'dueOn'] as const

export function NewTaskForm() {
  const { createTask } = useTaskActions()
  const { defaultStatus } = useStatuses()
  // Details stay tucked away so a quick add is still one line.
  const [showDetails, setShowDetails] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    clearErrors,
    control,
    formState: { errors },
  } = useForm<TaskFormValues>({ resolver: zodResolver(taskSchema), defaultValues: EMPTY })

  const onSubmit = handleSubmit(async (values) => {
    // Clear right away: the optimistic task is already in the list, so the
    // next one can be typed without waiting for the server.
    reset(EMPTY)
    setShowDetails(false)
    setFocus('title')
    const payload = await submitMutation(
      () => createTask(toInput(values), defaultStatus?.id),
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
  const wide = useMediaQuery(WIDE)
  const form = useRef<HTMLFormElement>(null)

  // A validation message is about this attempt: once focus moves somewhere
  // outside the form, or on Escape in a text field, it goes rather than
  // lingering over other work. Field errors only: a server error stays.
  // (focusin, not blur: clicking something unfocusable inside the form, or
  // a button in Safari, blurs with no target and must not count.)
  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (form.current && !form.current.contains(event.target as Node)) clearErrors(FIELDS)
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [clearErrors])

  const toggleDetails = () => {
    const next = !showDetails
    setShowDetails(next)
    if (next) requestAnimationFrame(() => setFocus(wide ? 'description' : 'priority'))
  }

  const title = (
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
  )
  const fields = (
    <>
      <NativeSelect aria-label="Priority" className="w-full sm:w-auto" {...register('priority')}>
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
    </>
  )
  const details = (
    <Button
      type="button"
      variant="ghost"
      className="max-sm:-ml-2.5"
      aria-expanded={showDetails}
      aria-controls="new-task-details"
      onClick={toggleDetails}
    >
      Details
      <ChevronDownIcon
        aria-hidden
        className={showDetails ? 'rotate-180 transition-transform' : 'transition-transform'}
      />
    </Button>
  )
  const add = (
    <Button type="submit" className="max-sm:size-9">
      <PlusIcon aria-hidden />
      {/* Phones: icon only; the name stays for screen readers. */}
      <span className="max-sm:sr-only">Add</span>
    </Button>
  )
  // Phones, details closed: what's set under them stays visible.
  const [priority, dueOn] = useWatch({ control, name: ['priority', 'dueOn'] })
  const hidden = [
    priority !== EMPTY.priority && `${PRIORITY_LABELS[priority]} priority`,
    dueOn && dueLabel(dueOn),
  ].filter(Boolean)

  return (
    <form
      ref={form}
      onSubmit={onSubmit}
      noValidate
      aria-label="New task"
      className="space-y-2"
      onKeyDown={(event) => {
        // Not when Escape closes a native select or date picker.
        const target = event.target as HTMLElement
        if (
          event.key === 'Escape' &&
          (target.tagName === 'TEXTAREA' || target.id === 'new-task-title')
        )
          clearErrors(FIELDS)
      }}
    >
      <FormError message={errors.root?.server?.message} />
      {/* The DOM follows each layout's visual order, so tab and reading
          order match what's on screen. */}
      {wide ? (
        <div className="flex gap-2">
          {title}
          {fields}
          {details}
          {add}
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            {title}
            {add}
          </div>
          <div className="flex items-center gap-2">
            {details}
            {!showDetails && hidden.length > 0 && (
              <span className="text-muted-foreground truncate text-sm">{hidden.join(' · ')}</span>
            )}
          </div>
        </>
      )}
      <div id="new-task-details" className="space-y-2" hidden={!showDetails}>
        {showDetails && !wide && <div className="grid grid-cols-2 gap-2">{fields}</div>}
        {showDetails && (
          <Textarea
            id="new-task-description"
            aria-label="New task description"
            placeholder={
              wide ? 'Add a description… (Ctrl+Enter to add the task)' : 'Add a description…'
            }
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
      </div>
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

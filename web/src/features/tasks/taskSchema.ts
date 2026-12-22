import { z } from 'zod'

// Mirrors the API's Task validations for instant feedback.
export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give the task a title')
    .max(200, 'Keep the title under 200 characters'),
  description: z.string().max(10_000, 'Description is too long'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  dueOn: z.string(), // '' = no due date (native date input)
})

export type TaskFormValues = z.infer<typeof taskSchema>
export const TASK_FIELDS = ['title', 'description', 'priority', 'dueOn'] as const

export const toInput = (values: TaskFormValues) => ({
  title: values.title.trim(),
  description: values.description.trim() || null,
  priority: values.priority,
  dueOn: values.dueOn || null,
})

export const PRIORITY_LABELS = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' } as const

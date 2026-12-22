import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// A styled native <select>: fully accessible and keyboard-friendly on every
// platform (including mobile pickers) with no extra JavaScript.
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'border-input bg-background h-9 rounded-md border px-2 text-sm shadow-xs outline-none',
        'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

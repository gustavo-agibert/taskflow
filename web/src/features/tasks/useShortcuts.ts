import { useEffect } from 'react'
import { useSearchParams } from 'react-router'

const FILTER_KEYS: Record<string, string | null> = { '1': null, '2': 'pending', '3': 'completed' }

export const SHORTCUTS = [
  { keys: ['n'], label: 'New task' },
  { keys: ['/'], label: 'Search' },
  { keys: ['1'], label: 'Show all' },
  { keys: ['2'], label: 'Show pending' },
  { keys: ['3'], label: 'Show completed' },
  { keys: ['?'], label: 'Show these shortcuts' },
  { keys: ['Esc'], label: 'Cancel editing, close dialogs' },
] as const

// Typing in a field, or holding a modifier (browser and OS shortcuts),
// never triggers an app shortcut.
function ignored(event: KeyboardEvent) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return true
  const target = event.target as HTMLElement | null
  return !!target?.closest(
    'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"]',
  )
}

function focus(id: string) {
  const element = document.getElementById(id)
  element?.focus()
  return !!element
}

// Single-key shortcuts for the task page, GitHub/Gmail style.
export function useShortcuts({ onHelp }: { onHelp: () => void }) {
  const [, setParams] = useSearchParams()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (ignored(event)) return
      let handled = true
      if (event.key === 'n') handled = focus('new-task-title')
      else if (event.key === '/') handled = focus('task-search')
      else if (event.key === '?') onHelp()
      else if (event.key in FILTER_KEYS) {
        const status = FILTER_KEYS[event.key]
        setParams((params) => {
          const next = new URLSearchParams(params)
          if (status) next.set('status', status)
          else next.delete('status')
          return next
        })
      } else handled = false
      // e.g. keep "/" and "n" from being typed into the field just focused
      if (handled) event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onHelp, setParams])
}

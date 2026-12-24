import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { storedSetting } from '@/lib/stored-setting'

export const SHORTCUTS = [
  { keys: ['n'], label: 'New task' },
  { keys: ['/'], label: 'Search' },
  { keys: ['1'], label: 'Show all' },
  { keys: ['2', '–', '9'], label: 'Show a status, in tab order' },
  { keys: ['b'], label: 'Switch between list and board' },
  { keys: ['?'], label: 'Show these shortcuts' },
  { keys: ['Esc'], label: 'Cancel editing, close dialogs' },
] as const

// Single-character shortcuts can fire by accident (speech input dictating
// "two", a stray key), so people can turn them off (WCAG 2.1.4). On by
// default; the switch is in the shortcuts dialog. Saved per browser.
export const shortcutsSetting = storedSetting<'on' | 'off'>('shortcuts', ['on', 'off'], 'on')

// Where keys belong to something else: text entry, and widgets that use
// letters and digits themselves (menus' typeahead, dialogs, listboxes).
// Checkboxes and radios don't take text, so shortcuts still work there.
const OWNS_KEYS = [
  'input:not([type="checkbox"]):not([type="radio"])',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(', ')

// Holding a modifier means a browser or OS shortcut, never an app one.
function ignored(event: KeyboardEvent) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return true
  const target = event.target as HTMLElement | null
  return !!target?.closest?.(OWNS_KEYS)
}

function focus(id: string) {
  const element = document.getElementById(id)
  element?.focus()
  return !!element
}

// Single-key shortcuts for the task page, GitHub/Gmail style.
// filters: what 1–9 switch to, in order (null = all).
export function useShortcuts({
  onHelp,
  onToggleView,
  filters,
}: {
  onHelp: () => void
  onToggleView: () => void
  // Empty on the board, where the number keys do nothing.
  filters: ReadonlyArray<string | null>
}) {
  const [, setParams] = useSearchParams()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (shortcutsSetting.get() === 'off' || ignored(event)) return
      let handled = true
      if (event.key.toLowerCase() === 'n') handled = focus('new-task-title')
      else if (event.key === '/') handled = focus('task-search')
      else if (event.key === '?') onHelp()
      else if (event.key.toLowerCase() === 'b') onToggleView()
      else if (/^[1-9]$/.test(event.key) && Number(event.key) <= filters.length) {
        const status = filters[Number(event.key) - 1]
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
  }, [onHelp, onToggleView, setParams, filters])
}

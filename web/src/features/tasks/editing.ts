import { useCallback, useEffect, useSyncExternalStore } from 'react'

// Which task is open in the inline editor: one at a time, so opening
// another closes the first (as Escape would, discarding its changes) and
// Escape always closes the editor the user is looking at.
let editingId: string | null = null
const listeners = new Set<() => void>()

function setEditingId(id: string | null) {
  if (id === editingId) return
  editingId = id
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

// Each row re-renders only when its own answer changes.
export function useEditing(taskId: string) {
  const editing = useSyncExternalStore(subscribe, () => editingId === taskId)
  const open = useCallback(() => setEditingId(taskId), [taskId])
  const close = useCallback(() => {
    if (editingId === taskId) setEditingId(null)
  }, [taskId])
  // A row that goes away (deleted, filtered out, list left, signed out)
  // takes its editor with it, so it can't reopen when the row comes back.
  useEffect(() => close, [close])
  return { editing, open, close }
}

export const resetEditing = () => setEditingId(null)

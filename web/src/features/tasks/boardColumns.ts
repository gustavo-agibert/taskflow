import { useSyncExternalStore } from 'react'

// Which board columns are collapsed, per browser. Done columns start
// collapsed (they only grow), open ones expanded; a column the user
// toggles remembers it. Every tab sees a change at once.
const KEY = 'board-collapsed'
const listeners = new Set<() => void>()

function read(): Record<string, boolean> {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

let snapshot = read()

// One storage listener for every column, added with the first subscriber.
function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return
  snapshot = read()
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(notify)
  return () => {
    listeners.delete(notify)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export function setCollapsed(statusId: string, collapsed: boolean) {
  snapshot = { ...snapshot, [statusId]: collapsed }
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot))
  } catch {
    // Not saved, but still applied for this page.
  }
  listeners.forEach((notify) => notify())
}

export function useCollapsed(statusId: string, done: boolean) {
  const saved = useSyncExternalStore(subscribe, () => snapshot[statusId])
  return saved ?? done
}

export const isCollapsed = (statusId: string, done: boolean) => snapshot[statusId] ?? done

// For tests.
export function resetCollapsed() {
  snapshot = {}
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

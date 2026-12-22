import { useSyncExternalStore } from 'react'

// A per-browser setting in localStorage that every component (and every
// open tab, via the `storage` event) sees change at once. Values outside
// `allowed` (corrupt or from an older version) read as the default.
export function storedSetting<T extends string>(key: string, allowed: readonly T[], fallback: T) {
  const listeners = new Set<() => void>()

  const get = (): T => {
    try {
      const value = localStorage.getItem(key)
      return allowed.includes(value as T) ? (value as T) : fallback
    } catch {
      return fallback // storage blocked
    }
  }

  const set = (value: T) => {
    try {
      if (value === fallback) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch {
      // Not saved, but still applied for this page.
    }
    listeners.forEach((notify) => notify())
  }

  const subscribe = (notify: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) notify()
    }
    listeners.add(notify)
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(notify)
      window.removeEventListener('storage', onStorage)
    }
  }

  const use = () => useSyncExternalStore(subscribe, get, () => fallback)

  return { get, set, subscribe, use }
}

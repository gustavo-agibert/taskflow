import { useCallback, useEffect, useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'

const KEY = 'theme'
const listeners = new Set<() => void>()
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)')

function read(): Theme {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system' // storage blocked: follow the OS
  }
}

export function applyTheme(theme: Theme = read()) {
  const dark = theme === 'dark' || (theme === 'system' && systemDark().matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function setTheme(theme: Theme) {
  try {
    if (theme === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, theme)
  } catch {
    // Not saved, but still applied for this page.
  }
  applyTheme(theme)
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

// System / light / dark, saved per browser. index.html applies it before
// first paint; this keeps it applied when the OS setting changes.
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => 'system' as const)

  useEffect(() => {
    if (theme !== 'system') return
    const media = systemDark()
    const follow = () => applyTheme('system')
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [theme])

  return [theme, useCallback((next: Theme) => setTheme(next), [])] as const
}

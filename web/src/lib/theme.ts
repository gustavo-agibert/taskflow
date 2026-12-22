import { useCallback, useEffect } from 'react'
import { storedSetting } from './stored-setting'

export type Theme = 'system' | 'light' | 'dark'

// public/theme-init.js applies the same rule before first paint; keep the
// key and values in step with it.
const theme = storedSetting<Theme>('theme', ['system', 'light', 'dark'], 'system')
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)')

export function applyTheme(value: Theme = theme.get()) {
  const dark = value === 'dark' || (value === 'system' && systemDark().matches)
  document.documentElement.classList.toggle('dark', dark)
}

// System / light / dark, saved per browser and shared by its tabs.
export function useTheme() {
  const value = theme.use()

  // Applied on every change, including one made in another tab.
  useEffect(() => {
    applyTheme(value)
    if (value !== 'system') return
    const media = systemDark()
    const follow = () => applyTheme('system')
    media.addEventListener('change', follow)
    return () => media.removeEventListener('change', follow)
  }, [value])

  return [value, useCallback((next: Theme) => theme.set(next), [])] as const
}

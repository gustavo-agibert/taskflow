import { act, renderHook } from '@testing-library/react'
import { applyTheme, useTheme } from './theme'

const isDark = () => document.documentElement.classList.contains('dark')

describe('theme', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
  })

  it('follows the OS by default, and saves an explicit choice', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current[0]).toBe('system')
    expect(isDark()).toBe(false)

    act(() => result.current[1]('dark'))
    expect(result.current[0]).toBe('dark')
    expect(isDark()).toBe(true)
    expect(localStorage.getItem('theme')).toBe('dark')

    act(() => result.current[1]('system'))
    expect(localStorage.getItem('theme')).toBeNull()
    expect(isDark()).toBe(false)
  })

  it('ignores a corrupt saved value', () => {
    localStorage.setItem('theme', 'purple')
    applyTheme()
    expect(isDark()).toBe(false)
    expect(renderHook(() => useTheme()).result.current[0]).toBe('system')
  })

  it('uses the dark OS preference under "system"', () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      ...original(query),
      matches: true,
    })) as typeof original
    try {
      applyTheme('system')
      expect(isDark()).toBe(true)
    } finally {
      window.matchMedia = original
    }
  })

  it('follows a change made in another tab', () => {
    const { result } = renderHook(() => useTheme())
    localStorage.setItem('theme', 'dark') // what the other tab wrote
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }))
    })

    expect(result.current[0]).toBe('dark')
    expect(isDark()).toBe(true)
  })
})

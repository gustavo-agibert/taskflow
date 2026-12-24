import { useSyncExternalStore } from 'react'

// Tailwind's `sm` breakpoint (40rem). For layouts whose DOM order has to
// change with the screen, so reading and tab order follow what's shown
// (CSS `order` would only move things visually).
export const WIDE = '(min-width: 40rem)'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
  )
}

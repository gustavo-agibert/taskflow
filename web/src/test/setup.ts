import '@testing-library/jest-dom/vitest'
import { resetCollapsed } from '@/features/tasks/boardColumns'
import { resetEditing } from '@/features/tasks/editing'
import { resetShiftedClick } from '@/features/tasks/shiftedClick'

// jsdom has no matchMedia; the theme code asks it for the OS preference.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList

// Task rows share state across the page (last click, open editor): start clean.
afterEach(() => {
  resetShiftedClick()
  resetEditing()
  resetCollapsed()
})

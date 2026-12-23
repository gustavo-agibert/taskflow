import '@testing-library/jest-dom/vitest'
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

// The task rows remember the last click (see shiftedClick.ts); start clean.
afterEach(() => resetShiftedClick())

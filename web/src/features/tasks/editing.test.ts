import { act, renderHook } from '@testing-library/react'
import { useEditing } from './editing'

it('forgets the open editor when its row goes away', () => {
  const first = renderHook(() => useEditing('1'))
  act(() => first.result.current.open())
  expect(first.result.current.editing).toBe(true)

  first.unmount()

  // The row comes back (filter switched, page revisited, signed in again).
  const again = renderHook(() => useEditing('1'))
  expect(again.result.current.editing).toBe(false)
})

it("leaves another row's editor open when an unrelated row goes away", () => {
  const editingRow = renderHook(() => useEditing('1'))
  const otherRow = renderHook(() => useEditing('2'))
  act(() => editingRow.result.current.open())

  otherRow.unmount()

  expect(editingRow.result.current.editing).toBe(true)
})

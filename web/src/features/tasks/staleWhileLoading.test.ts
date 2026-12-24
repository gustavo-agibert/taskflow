import { renderHook } from '@testing-library/react'
import { useStaleWhileLoading } from './staleWhileLoading'

type Props = { data?: string; error?: Error; vars: object }
const setup = (initial: Props) =>
  renderHook((p: Props) => useStaleWhileLoading(p.data, p.error, p.vars), {
    initialProps: initial,
  })

describe('useStaleWhileLoading', () => {
  it('keeps the last result while new variables load', () => {
    const { result, rerender } = setup({ data: 'A', vars: { f: 'a' } })
    expect(result.current).toEqual({ data: 'A', stale: false })

    rerender({ vars: { f: 'b' } })
    expect(result.current).toEqual({ data: 'A', stale: true })

    rerender({ data: 'B', vars: { f: 'b' } })
    expect(result.current).toEqual({ data: 'B', stale: false })
  })

  it('shows the loading state when the same list reloads (eviction, refetch)', () => {
    const { result, rerender } = setup({ data: 'A', vars: { f: 'a' } })
    rerender({ vars: { f: 'a' } })
    expect(result.current).toEqual({ data: undefined, stale: false })
  })

  it("doesn't bring back another list on error, or on retry after one", () => {
    const { result, rerender } = setup({ data: 'A', vars: { f: 'a' } })
    rerender({ error: new Error('down'), vars: { f: 'b' } })
    expect(result.current).toEqual({ data: undefined, stale: false })

    rerender({ vars: { f: 'b' } }) // Try again: loading, not filter a's list
    expect(result.current).toEqual({ data: undefined, stale: false })
  })

  it('has nothing to keep on the first load', () => {
    const { result } = setup({ vars: { f: 'a' } })
    expect(result.current).toEqual({ data: undefined, stale: false })
  })
})

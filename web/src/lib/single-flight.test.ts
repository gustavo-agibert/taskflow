import { act, renderHook } from '@testing-library/react'
import { useSingleFlight } from './single-flight'

describe('useSingleFlight', () => {
  it('drops calls while one is running, and runs again once it settles', async () => {
    let finish = () => {}
    const submit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const { result } = renderHook(() => useSingleFlight(submit))
    const event = { preventDefault: vi.fn() } as never

    let first!: Promise<void>
    act(() => {
      first = result.current(event)
      void result.current(event)
      void result.current(event)
    })
    expect(submit).toHaveBeenCalledOnce()
    expect(
      (event as { preventDefault: ReturnType<typeof vi.fn> }).preventDefault,
    ).toHaveBeenCalledTimes(2)

    await act(async () => {
      finish()
      await first
    })
    void result.current()
    expect(submit).toHaveBeenCalledTimes(2)
  })

  it('runs again after a failure', async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined)
    const { result } = renderHook(() => useSingleFlight(submit))

    await expect(result.current()).rejects.toThrow('boom')
    await result.current()
    expect(submit).toHaveBeenCalledTimes(2)
  })
})

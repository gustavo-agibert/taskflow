import type { ApolloClient } from '@apollo/client'
import { resetStoreSafely } from './apollo'

const clientRejecting = (error: unknown) =>
  ({ resetStore: vi.fn().mockRejectedValue(error) }) as unknown as ApolloClient

describe('resetStoreSafely', () => {
  it('treats requests aborted by the reset as expected', async () => {
    await expect(
      resetStoreSafely(clientRejecting(new DOMException('aborted', 'AbortError'))),
    ).resolves.toBeUndefined()
  })

  it('rethrows real failures', async () => {
    await expect(resetStoreSafely(clientRejecting(new Error('boom')))).rejects.toThrow('boom')
  })
})

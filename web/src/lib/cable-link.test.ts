import { gql } from '@apollo/client'
import { execute } from '@apollo/client/link'
import { ActionCableLink } from './cable-link'

type Mixin = {
  connected: (this: { perform: typeof perform }) => void
  received: (payload: unknown) => void
}

const perform = vi.fn()
const unsubscribe = vi.fn()
const disconnect = vi.fn()
let mixin: Mixin
let params: unknown

vi.mock('@rails/actioncable', () => ({
  createConsumer: vi.fn(() => ({
    disconnect,
    subscriptions: {
      create: (p: unknown, m: Mixin) => {
        params = p
        mixin = m
        return { unsubscribe }
      },
    },
  })),
}))

const SUBSCRIPTION = gql`
  subscription Events {
    taskEvents {
      kind
    }
  }
`

function subscribe(link: ActionCableLink) {
  const next = vi.fn()
  const complete = vi.fn()
  const sub = execute(link, { query: SUBSCRIPTION }, { client: {} as never }).subscribe({
    next,
    complete,
  })
  return { next, complete, sub }
}

describe('ActionCableLink', () => {
  beforeEach(() => vi.clearAllMocks())

  it('subscribes on the GraphqlChannel once connected', () => {
    subscribe(new ActionCableLink())
    mixin.connected.call({ perform })

    expect(params).toMatchObject({ channel: 'GraphqlChannel' })
    expect(perform).toHaveBeenCalledWith(
      'execute',
      expect.objectContaining({ operationName: 'Events' }),
    )
  })

  it('emits results, skips the empty acknowledgement, and completes when the server is done', () => {
    const { next, complete } = subscribe(new ActionCableLink())
    mixin.received({ result: {}, more: true })
    mixin.received({ result: { data: { taskEvents: { kind: 'CREATED' } } }, more: true })
    mixin.received({ result: { errors: [{ message: 'nope' }] }, more: false })

    expect(next.mock.calls.map(([r]) => r)).toEqual([
      { data: { taskEvents: { kind: 'CREATED' } } },
      { errors: [{ message: 'nope' }] },
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('resubscribes and asks to catch up after a reconnect', () => {
    const onReconnect = vi.fn()
    subscribe(new ActionCableLink({ onReconnect }))

    mixin.connected.call({ perform })
    expect(onReconnect).not.toHaveBeenCalled()
    mixin.connected.call({ perform })

    expect(perform).toHaveBeenCalledTimes(2)
    expect(onReconnect).toHaveBeenCalledOnce()
  })

  it('leaves the channel on unsubscribe and closes the socket on disconnect', () => {
    const link = new ActionCableLink()
    const { sub } = subscribe(link)
    sub.unsubscribe()
    link.disconnect()

    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(disconnect).toHaveBeenCalledOnce()
  })
})

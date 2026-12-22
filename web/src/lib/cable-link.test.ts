import { gql } from '@apollo/client'
import { execute } from '@apollo/client/link'
import { ActionCableLink } from './cable-link'
import { setLiveStatus, useLiveStatus } from './live-status'
import { renderHook } from '@testing-library/react'

type Mixin = {
  connected: (this: { perform: typeof perform }) => void
  disconnected: (data?: { willAttemptReconnect?: boolean }) => void
  rejected: () => void
  received: (payload: unknown) => void
}

const perform = vi.fn()
const unsubscribe = vi.fn()
const disconnect = vi.fn()
let mixins: Mixin[] = []
let mixin: Mixin
let params: unknown

vi.mock('@rails/actioncable', () => ({
  createConsumer: vi.fn(() => ({
    disconnect,
    subscriptions: {
      create: (p: unknown, m: Mixin) => {
        params = p
        mixin = m
        mixins.push(m)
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

function subscribe(link: ActionCableLink, query = SUBSCRIPTION) {
  const next = vi.fn()
  const complete = vi.fn()
  const error = vi.fn()
  const sub = execute(link, { query }, { client: {} as never }).subscribe({
    next,
    complete,
    error,
  })
  return { next, complete, error, sub }
}

const OTHER = gql`
  subscription Other {
    taskEvents {
      kind
    }
  }
`

describe('ActionCableLink', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mixins = []
    setLiveStatus('connecting')
  })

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
    mixin.received({ result: {}, more: true, ack: true })
    mixin.received({ result: { data: {} }, more: true, ack: true }) // the subscribe reply
    mixin.received({ result: { data: {} }, more: true }) // not an ack: an event, passed on
    mixin.received({ result: { data: { taskEvents: { kind: 'CREATED' } } }, more: true })
    mixin.received({ result: { errors: [{ message: 'nope' }] }, more: false })

    expect(next.mock.calls.map(([r]) => r)).toEqual([
      { data: {} },
      { data: { taskEvents: { kind: 'CREATED' } } },
      { errors: [{ message: 'nope' }] },
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('resubscribes after a reconnect, and catches up once however many subscriptions', () => {
    const onReconnect = vi.fn()
    const link = new ActionCableLink({ onReconnect })
    subscribe(link)
    subscribe(link, OTHER)

    mixins.forEach((m) => m.connected.call({ perform }))
    expect(onReconnect).not.toHaveBeenCalled()
    mixins.forEach((m) => m.disconnected({ willAttemptReconnect: true }))
    mixins.forEach((m) => m.connected.call({ perform }))

    expect(perform).toHaveBeenCalledTimes(4)
    expect(onReconnect).toHaveBeenCalledOnce()
  })

  it('catches up when the socket failed before it ever connected', () => {
    const onReconnect = vi.fn()
    subscribe(new ActionCableLink({ onReconnect }))

    mixin.disconnected({ willAttemptReconnect: true })
    mixin.connected.call({ perform })

    expect(onReconnect).toHaveBeenCalledOnce()
  })

  it('shares one server subscription between identical subscribers', () => {
    const link = new ActionCableLink()
    const a = subscribe(link)
    const b = subscribe(link)
    mixin.received({ result: { data: { taskEvents: { kind: 'CREATED' } } }, more: true })

    expect(mixins).toHaveLength(1)
    expect(a.next).toHaveBeenCalledOnce()
    expect(b.next).toHaveBeenCalledOnce()

    a.sub.unsubscribe()
    expect(unsubscribe).not.toHaveBeenCalled()
    b.sub.unsubscribe()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })

  it.each([
    ['refuses the socket', (m: Mixin) => m.rejected()],
    ['closes it for good', (m: Mixin) => m.disconnected({ willAttemptReconnect: false })],
  ])('reports UNAUTHENTICATED when the server %s', (_, refuse) => {
    const onUnauthenticated = vi.fn()
    const { error } = subscribe(new ActionCableLink({ onUnauthenticated }))
    refuse(mixin)

    expect(onUnauthenticated).toHaveBeenCalledOnce()
    expect(error.mock.calls[0][0].extensions.code).toBe('UNAUTHENTICATED')
  })

  it("doesn't take its own sign-out disconnect for a refusal", () => {
    const onUnauthenticated = vi.fn()
    const link = new ActionCableLink({ onUnauthenticated })
    subscribe(link)
    link.disconnect()
    mixin.disconnected({ willAttemptReconnect: false })

    expect(onUnauthenticated).not.toHaveBeenCalled()
  })

  it('leaves the channel on unsubscribe and closes the socket on disconnect', () => {
    const link = new ActionCableLink()
    const { sub } = subscribe(link)
    sub.unsubscribe()
    link.disconnect()

    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('reports live once the server acknowledges, and connecting after a drop', () => {
    const { result, rerender } = renderHook(() => useLiveStatus())
    subscribe(new ActionCableLink())
    mixin.received({ result: { data: {} }, more: true })
    rerender()
    expect(result.current).toBe('connecting') // only an ack counts
    mixin.received({ result: { data: {} }, more: true, ack: true })
    rerender()
    expect(result.current).toBe('live')

    mixin.disconnected({ willAttemptReconnect: true })
    rerender()
    expect(result.current).toBe('connecting')
  })

  it('is no longer live once the last subscription closes', () => {
    const { result, rerender } = renderHook(() => useLiveStatus())
    const { sub } = subscribe(new ActionCableLink())
    mixin.received({ result: { data: {} }, more: true, ack: true })
    sub.unsubscribe()
    rerender()

    expect(result.current).toBe('connecting')
  })
})

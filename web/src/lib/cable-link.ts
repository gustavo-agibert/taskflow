import { ApolloLink } from '@apollo/client'
import { createConsumer, type Consumer } from '@rails/actioncable'
import { GraphQLError, print } from 'graphql'
import { Observable, share } from 'rxjs'
import { setLiveStatus } from './live-status'

// `ack` marks the server's reply to the subscribe (see GraphqlChannel).
type Payload = { result: ApolloLink.Result; more: boolean; ack?: boolean }

type Options = {
  url?: string
  // Events sent while the socket was down are lost: the app refetches
  // what's on screen when it comes back. Called once per reconnect, however
  // many subscriptions are open.
  onReconnect?: () => void
  // The server refused or closed the socket for lack of a valid session.
  onUnauthenticated?: () => void
}

let nextChannelId = 0

const keyOf = (op: ApolloLink.Operation) =>
  `${op.operationName}:${print(op.query)}:${JSON.stringify(op.variables)}`

const unauthenticated = () =>
  new GraphQLError('Your session has ended', { extensions: { code: 'UNAUTHENTICATED' } })

// Carries GraphQL subscriptions over Action Cable (the API's GraphqlChannel).
// SHOWCASE: hand-written rather than taking a dependency, because the usual
// ActionCableLink targets Apollo 3's Observable, not Apollo 4's rxjs.
//
// One socket per client, opened on the first subscription. Same origin
// (Vite proxies /cable), so the session cookie authenticates it.
export class ActionCableLink extends ApolloLink {
  private consumer: Consumer | null = null
  private readonly options: Options
  // Set when the socket drops (including a failed first attempt), cleared
  // by the first channel to connect again: one catch-up per reconnect.
  private missedEvents = false
  // Identical subscriptions share one server subscription.
  private readonly shared = new Map<string, Observable<ApolloLink.Result>>()

  constructor(options: Options = {}) {
    super()
    this.options = options
  }

  request(operation: ApolloLink.Operation) {
    const key = keyOf(operation)
    let observable = this.shared.get(key)
    if (!observable) {
      observable = this.open(operation).pipe(share())
      this.shared.set(key, observable)
    }
    return observable
  }

  private open(operation: ApolloLink.Operation) {
    return new Observable<ApolloLink.Result>((observer) => {
      this.consumer ??= createConsumer(this.options.url ?? '/cable')
      // eslint-disable-next-line @typescript-eslint/no-this-alias -- the mixin's `this` is the channel
      const link = this
      const key = keyOf(operation)

      const channel = this.consumer.subscriptions.create(
        { channel: 'GraphqlChannel', channelId: `${Date.now()}-${++nextChannelId}` },
        {
          // Also called after every reconnect, when the server has dropped
          // the old subscription: subscribe again, then catch up.
          connected() {
            this.perform('execute', {
              query: print(operation.query),
              variables: operation.variables,
              operationName: operation.operationName,
            })
            if (link.missedEvents) {
              link.missedEvents = false
              link.options.onReconnect?.()
            }
          },
          disconnected({ willAttemptReconnect }: { willAttemptReconnect?: boolean } = {}) {
            link.missedEvents = true
            setLiveStatus('connecting')
            // The server closed the socket for good: its session is gone.
            if (willAttemptReconnect === false && link.consumer) {
              link.options.onUnauthenticated?.()
              observer.error(unauthenticated())
            }
          },
          rejected() {
            link.options.onUnauthenticated?.()
            observer.error(unauthenticated())
          },
          received({ result, more, ack }: Payload) {
            // The subscribe reply: events flow from now on. graphql-ruby
            // sends it with no data, so there is usually nothing to emit.
            const empty = !result.errors && Object.keys(result.data ?? {}).length === 0
            if (ack && more) setLiveStatus('live')
            if (!(ack && empty)) observer.next(result)
            if (!more) observer.complete()
          },
        },
      )

      return () => {
        this.shared.delete(key)
        channel.unsubscribe()
        // Nothing subscribed any more (e.g. remounting): not live until the
        // next acknowledgement.
        if (this.shared.size === 0) setLiveStatus('connecting')
      }
    })
  }

  // Sign-out: close the socket now (the server closes it too); a new one
  // opens with the next subscription.
  disconnect() {
    const consumer = this.consumer
    this.consumer = null // first, so the close isn't taken for a refusal
    consumer?.disconnect()
    setLiveStatus('connecting')
    this.missedEvents = false
  }
}

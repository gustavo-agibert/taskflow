import { ApolloLink } from '@apollo/client'
import { createConsumer, type Consumer } from '@rails/actioncable'
import { print } from 'graphql'
import { Observable } from 'rxjs'

type Payload = { result: ApolloLink.Result; more: boolean }

type Options = {
  url?: string
  // Events sent while the socket was down are lost: the app refetches
  // what's on screen when it comes back.
  onReconnect?: () => void
}

let nextChannelId = 0

// Carries GraphQL subscriptions over Action Cable (the API's GraphqlChannel).
// Hand-written (about 50 lines) rather than taking a dependency, because the
// usual ActionCableLink targets Apollo 3's Observable, not Apollo 4's rxjs.
//
// One socket per client, opened on the first subscription. Same origin
// (Vite proxies /cable), so the session cookie authenticates it.
export class ActionCableLink extends ApolloLink {
  private consumer: Consumer | null = null
  private readonly options: Options

  constructor(options: Options = {}) {
    super()
    this.options = options
  }

  request(operation: ApolloLink.Operation) {
    return new Observable<ApolloLink.Result>((observer) => {
      this.consumer ??= createConsumer(this.options.url ?? '/cable')
      const onReconnect = this.options.onReconnect
      let connectedBefore = false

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
            if (connectedBefore) onReconnect?.()
            connectedBefore = true
          },
          received({ result, more }: Payload) {
            // The subscribe acknowledgement carries no data; skip it.
            if (result.data || result.errors) observer.next(result)
            if (!more) observer.complete()
          },
        },
      )

      return () => channel.unsubscribe()
    })
  }

  // Sign-out: close the socket now (the server closes it too); a new one
  // opens with the next subscription.
  disconnect() {
    this.consumer?.disconnect()
    this.consumer = null
  }
}

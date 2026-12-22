import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { ErrorLink } from '@apollo/client/link/error'

// Called when the API says the session is gone (expired, signed out in
// another tab). Set by the app so this module stays framework-agnostic.
let onUnauthenticated: () => void = () => {}
export function setUnauthenticatedHandler(handler: () => void) {
  onUnauthenticated = handler
}

const errorLink = new ErrorLink(({ error }) => {
  if (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some((e) => e.extensions?.code === 'UNAUTHENTICATED')
  ) {
    onUnauthenticated()
  }
})

// Same origin (Vite proxies /graphql to Rails), so the httpOnly session
// cookie is sent automatically and no CORS or token handling is needed.
const httpLink = new HttpLink({ uri: '/graphql', credentials: 'same-origin' })

export function createApolloClient() {
  return new ApolloClient({
    link: ApolloLink.from([errorLink, httpLink]),
    cache: new InMemoryCache(),
  })
}

// resetStore() cancels requests that are still in flight (e.g. a refetch
// racing a sign-out) and rejects with an AbortError. That is the intended
// outcome of a reset, not a failure, so only real errors are rethrown.
export async function resetStoreSafely(client: ApolloClient) {
  try {
    await client.resetStore()
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
  }
}

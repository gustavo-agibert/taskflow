import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { ErrorLink } from '@apollo/client/link/error'
import { relayStylePagination } from '@apollo/client/utilities'

export function isUnauthenticated(error: unknown): boolean {
  return (
    CombinedGraphQLErrors.is(error) &&
    error.errors.some((e) => e.extensions?.code === 'UNAUTHENTICATED')
  )
}

// One cache definition, shared by the app and the tests, so tests exercise
// the real merge/key rules.
export function createCache() {
  return new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          // One cached list per filter combination; pages are merged by
          // (keyset) cursor. The sort is always passed explicitly, so the
          // key never depends on the user's saved preference.
          tasks: relayStylePagination(['status', 'search', 'sort']),
          taskCounts: { keyArgs: ['search'] },
        },
      },
    },
  })
}

type Options = {
  // Called when the API reports that the session is gone (expired, signed
  // out in another tab).
  onUnauthenticated: () => void
}

// Links are built per client (not module singletons), so the handler exists
// before the first request and tests get isolated clients.
export function createApolloClient({ onUnauthenticated }: Options) {
  const errorLink = new ErrorLink(({ error }) => {
    if (isUnauthenticated(error)) onUnauthenticated()
  })

  // Same origin (Vite proxies /graphql to Rails), so the httpOnly session
  // cookie is sent automatically and no CORS or token handling is needed.
  const httpLink = new HttpLink({ uri: '/graphql', credentials: 'same-origin' })

  return new ApolloClient({ link: ApolloLink.from([errorLink, httpLink]), cache: createCache() })
}

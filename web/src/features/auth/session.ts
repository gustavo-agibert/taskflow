import type { ApolloClient } from '@apollo/client'
import { disconnectLive } from '@/lib/apollo'
import { MeQuery } from './operations'

const ending = new WeakSet<ApolloClient>()

// The single way a session ends locally (sign-out, or the API saying the
// session is gone). Idempotent: many failing queries at once still end the
// session once. Nothing is refetched:
// 1. `me: null` first, so the route guard redirects and every protected
//    query unmounts;
// 2. then every other cached field is dropped and garbage-collected, so no
//    record of the previous user stays in memory.
// (clearStore() would make the still-mounted `me` query refetch instead.)
export async function endSession(client: ApolloClient) {
  if (ending.has(client)) return
  ending.add(client)
  try {
    disconnectLive(client)
    client.writeQuery({ query: MeQuery, data: { me: null } })
    await new Promise((resolve) => setTimeout(resolve, 0)) // let React unmount protected routes
    client.cache.modify({
      id: 'ROOT_QUERY',
      fields: (value, { fieldName, DELETE }) => (fieldName === 'me' ? value : DELETE),
    })
    client.cache.gc()
  } finally {
    ending.delete(client)
  }
}

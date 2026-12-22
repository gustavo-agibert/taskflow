import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useCallback } from 'react'
import { resetStoreSafely } from '@/lib/apollo'
import { MeQuery, SignOutMutation } from './operations'

// The session lives in an httpOnly cookie the app can't read, so "am I
// signed in?" is answered by the `me` query and kept in Apollo's cache.
export function useSession() {
  const { data, loading } = useQuery(MeQuery)
  return { user: data?.me ?? null, loading: loading && !data }
}

export function useSignOut() {
  const client = useApolloClient()
  const [signOut, { loading }] = useMutation(SignOutMutation)

  const run = useCallback(async () => {
    await signOut()
    // Drop everything cached for this user and refetch what's on screen;
    // `me` comes back null, so the route guard sends us to sign in.
    await resetStoreSafely(client)
  }, [client, signOut])

  return [run, { loading }] as const
}

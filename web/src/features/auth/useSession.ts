import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { friendlyErrorMessage } from '@/lib/errors'
import { MeQuery, SignOutMutation } from './operations'
import { endSession } from './session'

// The session lives in an httpOnly cookie the app can't read, so "am I
// signed in?" is answered by the `me` query and kept in Apollo's cache.
// `error` is separate from "signed out": an outage must not look like one.
export function useSession() {
  const { data, loading, error, refetch } = useQuery(MeQuery)
  return {
    user: data?.me ?? null,
    loading: loading && !data,
    error: data ? undefined : error,
    retry: refetch,
  }
}

export function useSignOut() {
  const client = useApolloClient()
  const [signOut] = useMutation(SignOutMutation)
  // Covers the request *and* the local reset, so the button can't be
  // pressed twice in between.
  const [pending, setPending] = useState(false)

  const run = useCallback(async () => {
    setPending(true)
    try {
      await signOut()
    } catch (error) {
      // The server session may still be alive: stay signed in and say so,
      // rather than pretending the user is signed out.
      toast.error(`Sign out failed. ${friendlyErrorMessage(error)}`)
      setPending(false)
      return
    }
    await endSession(client)
  }, [client, signOut])

  return [run, { loading: pending }] as const
}

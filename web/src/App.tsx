import { ApolloProvider } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { createApolloClient, resetStoreSafely, setUnauthenticatedHandler } from '@/lib/apollo'
import { routes } from './app/routes'

export default function App() {
  const [client] = useState(createApolloClient)
  const [router] = useState(() => createBrowserRouter(routes))

  // Session ended server-side (expired, signed out elsewhere): forget the
  // user; the route guard then sends them to sign in.
  useEffect(() => {
    setUnauthenticatedHandler(() => {
      void resetStoreSafely(client)
    })
  }, [client])

  return (
    <ApolloProvider client={client}>
      <RouterProvider router={router} />
      <Toaster richColors closeButton />
    </ApolloProvider>
  )
}

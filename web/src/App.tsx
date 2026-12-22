import { ApolloProvider } from '@apollo/client/react'
import { useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { endSession } from '@/features/auth/session'
import { createApolloClient } from '@/lib/apollo'
import { routes } from './app/routes'

const router = createBrowserRouter(routes)

export default function App() {
  // Session ended server-side (expired, signed out elsewhere): forget the
  // user locally; the route guard then sends them to sign in.
  const [client] = useState(() => {
    const instance = createApolloClient({ onUnauthenticated: () => void endSession(instance) })
    return instance
  })

  return (
    <ApolloProvider client={client}>
      <RouterProvider router={router} />
      <Toaster richColors closeButton />
    </ApolloProvider>
  )
}

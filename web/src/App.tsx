import { useEffect, useState } from 'react'

type Status = 'loading' | 'up' | 'down'

// Temporary scaffold page: proves the Vite → Rails GraphQL proxy works.
// Replaced by the real router and Apollo client in the next phase.
export default function App() {
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    fetch('/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ ping }' }),
    })
      .then((res) => res.json())
      .then((json: { data?: { ping?: string } }) =>
        setStatus(json.data?.ping === 'pong' ? 'up' : 'down'),
      )
      .catch(() => setStatus('down'))
  }, [])

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-2">
      <h1 className="text-3xl font-semibold tracking-tight">TaskFlow</h1>
      <p data-test="api-status" className="text-muted-foreground">
        API: {status}
      </p>
    </main>
  )
}

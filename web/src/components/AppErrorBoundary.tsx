import * as Sentry from '@sentry/react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

function Fallback() {
  return (
    <div
      role="alert"
      className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center"
    >
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        The page hit an unexpected error. Reloading usually fixes it; your tasks are safe.
      </p>
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </div>
  )
}

// Last line of defence for render errors: a friendly page instead of a
// blank one, and a report to Sentry when it's configured (a no-op otherwise).
export function AppErrorBoundary({ children }: { children: ReactNode }) {
  return <Sentry.ErrorBoundary fallback={<Fallback />}>{children}</Sentry.ErrorBoundary>
}

import { Navigate, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { safeRedirectPath } from '@/lib/redirect'
import { useSession } from './useSession'

function FullPageMessage({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-svh flex-col items-center justify-center gap-3">{children}</div>
}

function SessionGate({ children }: { children: (user: unknown) => React.ReactNode }) {
  const { user, loading, error, retry } = useSession()

  if (loading) {
    return (
      <FullPageMessage>
        <span role="status" className="text-muted-foreground text-sm">
          Loading…
        </span>
      </FullPageMessage>
    )
  }
  if (error) {
    return (
      <FullPageMessage>
        <p role="alert" className="text-sm">
          We couldn't check your session. The server may be unavailable.
        </p>
        <Button variant="outline" onClick={() => void retry()}>
          Try again
        </Button>
      </FullPageMessage>
    )
  }
  return children(user)
}

type FromState = { from?: unknown } | null

// Routes that need a signed-in user. Remembers where the user was going so
// sign-in can send them back.
export function RequireAuth() {
  const location = useLocation()
  return (
    <SessionGate>
      {(user) =>
        user ? (
          <Outlet />
        ) : (
          <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />
        )
      }
    </SessionGate>
  )
}

// Sign-in / sign-up. Once a user exists (e.g. right after signing in) this
// is the single place that redirects: back to where they were going, or
// to the task list.
export function RedirectIfSignedIn() {
  const state = useLocation().state as FromState
  return (
    <SessionGate>
      {(user) => (user ? <Navigate to={safeRedirectPath(state?.from)} replace /> : <Outlet />)}
    </SessionGate>
  )
}

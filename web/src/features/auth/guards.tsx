import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from './useSession'

function FullPageSpinner() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-svh items-center justify-center">
      <span className="text-muted-foreground text-sm">Loading…</span>
    </div>
  )
}

// Routes that need a signed-in user. Remembers where the user was going so
// sign-in can send them back.
export function RequireAuth() {
  const { user, loading } = useSession()
  const location = useLocation()

  if (loading) return <FullPageSpinner />
  if (!user)
    return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

// Sign-in / sign-up: pointless once signed in.
export function RedirectIfSignedIn() {
  const { user, loading } = useSession()

  if (loading) return <FullPageSpinner />
  if (user) return <Navigate to="/tasks" replace />
  return <Outlet />
}

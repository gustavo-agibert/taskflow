import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { reportError } from '@/lib/sentry'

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
// blank one, and a report to Sentry when it's configured (a no-op
// otherwise). Hand-written so the Sentry SDK stays out of the main bundle.
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    reportError(error)
  }

  render() {
    return this.state.failed ? <Fallback /> : this.props.children
  }
}

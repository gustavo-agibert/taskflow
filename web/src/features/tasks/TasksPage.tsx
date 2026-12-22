import { Button } from '@/components/ui/button'
import { useSession, useSignOut } from '@/features/auth/useSession'

// Shell for the task list; the list itself arrives in the next phase.
export function TasksPage() {
  const { user } = useSession()
  const [signOut, { loading }] = useSignOut()

  return (
    <div className="min-h-svh">
      <header className="border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="font-semibold tracking-tight">TaskFlow</span>
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground text-sm" data-test="current-user">
              {user?.emailAddress}
            </span>
            <Button variant="outline" size="sm" onClick={signOut} disabled={loading}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
      </main>
    </div>
  )
}

import { KeyboardIcon } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ThemeMenu } from '@/components/ThemeMenu'
import { Button } from '@/components/ui/button'
import { useSession, useSignOut } from '@/features/auth/useSession'
import { LiveIndicator } from './components/LiveIndicator'
import { LiveSync } from './components/LiveSync'
import { NewTaskForm } from './components/NewTaskForm'
import { SearchBox } from './components/SearchBox'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { SortSelect } from './components/SortSelect'
import { TaskFilters } from './components/TaskFilters'
import { TaskList } from './components/TaskList'
import { useListParams } from './useListParams'
import { useShortcuts } from './useShortcuts'

export function TasksPage() {
  const { user } = useSession()
  const [signOut, { loading }] = useSignOut()
  const { statusParam, status, search, setSearch } = useListParams()
  const [helpOpen, setHelpOpen] = useState(false)
  useShortcuts({ onHelp: useCallback(() => setHelpOpen(true), []) })

  if (!user) return null // RequireAuth guarantees a user; this narrows the type

  return (
    <div className="min-h-svh">
      <LiveSync />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <header className="border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <span className="font-semibold tracking-tight">TaskFlow</span>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <LiveIndicator />
            <span className="text-muted-foreground truncate text-sm" data-test="current-user">
              {user.emailAddress}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Keyboard shortcuts"
              aria-keyshortcuts="?"
              onClick={() => setHelpOpen(true)}
              className="hidden sm:inline-flex"
            >
              <KeyboardIcon aria-hidden />
            </Button>
            <ThemeMenu />
            <Button variant="outline" size="sm" onClick={signOut} disabled={loading}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <NewTaskForm />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TaskFilters current={statusParam} search={search} />
          <div className="flex items-center gap-3">
            <SearchBox value={search} onChange={setSearch} />
            <SortSelect userId={user.id} value={user.sortMode} />
          </div>
        </div>
        {/* The sort comes from the saved preference, but is passed explicitly
            so each sort has its own cached list (see createCache). */}
        <TaskList status={status} search={search} sort={user.sortMode} />
      </main>
    </div>
  )
}

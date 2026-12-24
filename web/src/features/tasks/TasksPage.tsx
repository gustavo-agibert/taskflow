import { KeyboardIcon, Settings2Icon } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { ThemeMenu } from '@/components/ThemeMenu'
import { Button } from '@/components/ui/button'
import { useSession, useSignOut } from '@/features/auth/useSession'
import { LiveIndicator } from './components/LiveIndicator'
import { LiveSync } from './components/LiveSync'
import { ManageStatusesDialog } from './components/ManageStatusesDialog'
import { NewTaskForm } from './components/NewTaskForm'
import { SearchBox } from './components/SearchBox'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { SortSelect } from './components/SortSelect'
import { TaskFilters } from './components/TaskFilters'
import { TaskList } from './components/TaskList'
import { useListParams } from './useListParams'
import { StatusBookProvider, useStatuses } from './statuses'
import { useShortcuts } from './useShortcuts'

export function TasksPage() {
  return (
    <StatusBookProvider>
      <TasksPageContent />
    </StatusBookProvider>
  )
}

function TasksPageContent() {
  const { user } = useSession()
  const [signOut, { loading }] = useSignOut()
  const { statusId: requested, search, setSearch } = useListParams()
  const book = useStatuses()
  // An id that isn't one of the user's statuses (an old link, a status
  // deleted elsewhere) shows everything, once the statuses are known.
  const current = requested && book.loaded && !book.byId.has(requested) ? null : requested
  const [helpOpen, setHelpOpen] = useState(false)
  const [statusesOpen, setStatusesOpen] = useState(false)
  const filters = useMemo(() => [null, ...book.statuses.map((s) => s.id)], [book.statuses])
  useShortcuts({ onHelp: useCallback(() => setHelpOpen(true), []), filters })

  if (!user) return null // RequireAuth guarantees a user; this narrows the type

  return (
    <div className="min-h-svh">
      <LiveSync />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <ManageStatusesDialog open={statusesOpen} onOpenChange={setStatusesOpen} book={book} />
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
        {/* Tabs get a row of their own: there is one per status. */}
        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 items-center gap-1">
            <TaskFilters current={current} search={search} book={book} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Manage statuses"
              onClick={() => setStatusesOpen(true)}
            >
              <Settings2Icon aria-hidden />
            </Button>
          </div>
          <div className="flex items-center gap-3 sm:justify-end">
            <SearchBox value={search} onChange={setSearch} />
            <SortSelect userId={user.id} value={user.sortMode} />
          </div>
        </div>
        {/* The sort comes from the saved preference, but is passed explicitly
            so each sort has its own cached list (see createCache). */}
        {requested && book.error && !book.loaded ? (
          <div role="alert" className="rounded-lg border px-6 py-10 text-center">
            <p className="font-medium">Couldn't load your statuses</p>
            <Button variant="outline" className="mt-4" onClick={book.retry}>
              Try again
            </Button>
          </div>
        ) : (
          (!requested || book.loaded) && (
            <TaskList
              statusId={current}
              statusName={current ? book.byId.get(current)?.name : undefined}
              search={search}
              sort={user.sortMode}
            />
          )
        )}
      </main>
    </div>
  )
}

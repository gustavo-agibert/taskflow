import { CircleHelpIcon, KanbanIcon, KeyboardIcon, ListIcon, Settings2Icon } from 'lucide-react'
import { useMutation } from '@apollo/client/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ThemeMenu } from '@/components/ThemeMenu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CompleteOnboardingMutation } from '@/features/auth/operations'
import { useSession, useSignOut } from '@/features/auth/useSession'
import { OnboardingTour } from '@/features/onboarding/OnboardingTour'
import { LiveIndicator } from './components/LiveIndicator'
import { LiveSync } from './components/LiveSync'
import { ManageStatusesDialog } from './components/ManageStatusesDialog'
import { NewTaskForm } from './components/NewTaskForm'
import { SearchBox } from './components/SearchBox'
import { ShortcutsDialog } from './components/ShortcutsDialog'
import { SortSelect } from './components/SortSelect'
import { TaskBoard } from './components/TaskBoard'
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
  const { statusId: requested, search, view, setSearch, setView } = useListParams()
  const board = view === 'board'
  const book = useStatuses()
  // An id that isn't one of the user's statuses (an old link, a status
  // deleted elsewhere) shows everything, once the statuses are known.
  const current = requested && book.loaded && !book.byId.has(requested) ? null : requested
  const keyboardButton = useRef<HTMLButtonElement>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [statusesOpen, setStatusesOpen] = useState(false)
  // The welcome tour opens by itself until the user has seen it once.
  const [tourOpen, setTourOpen] = useState(() => user?.onboarded === false)
  const helpButton = useRef<HTMLButtonElement>(null)
  const [completeOnboarding] = useMutation(CompleteOnboardingMutation)
  const needsOnboarding = user?.onboarded === false
  useEffect(() => {
    // Marked as seen as soon as it opens, so a reload doesn't show it again.
    // The response updates `me.onboarded` in the cache. Idempotent on the
    // server, so a repeat (StrictMode) is harmless; a failure only means
    // the tour shows again next time.
    if (needsOnboarding) completeOnboarding().catch(() => {})
  }, [needsOnboarding, completeOnboarding])
  const filters = useMemo(
    () => (board ? [] : [null, ...book.statuses.map((s) => s.id)]),
    [board, book.statuses],
  )
  useShortcuts({
    onHelp: useCallback(() => setHelpOpen(true), []),
    onToggleView: useCallback(() => setView(board ? 'list' : 'board'), [board, setView]),
    filters,
  })

  if (!user) return null // RequireAuth guarantees a user; this narrows the type

  return (
    <div className="min-h-svh">
      <LiveSync />
      <ShortcutsDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        returnFocus={keyboardButton}
        onTakeTour={() => {
          setHelpOpen(false)
          setTourOpen(true)
        }}
      />
      <OnboardingTour open={tourOpen} onOpenChange={setTourOpen} returnFocus={helpButton} />
      <ManageStatusesDialog open={statusesOpen} onOpenChange={setStatusesOpen} book={book} />
      <header className="border-b">
        {/* One fixed width (max-w-7xl) for the header and the page, in both views,
            so switching between List and Board never changes any width. */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <span className="font-semibold tracking-tight">TaskFlow</span>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <LiveIndicator />
            <span className="text-muted-foreground truncate text-sm" data-test="current-user">
              {user.emailAddress}
            </span>
            <Button
              ref={helpButton}
              variant="ghost"
              size="icon"
              aria-label="Help and tour"
              title="Help and tour"
              onClick={() => setTourOpen(true)}
              className="shrink-0"
            >
              <CircleHelpIcon aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              ref={keyboardButton}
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
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <div
            role="group"
            aria-label="View"
            aria-keyshortcuts="b"
            className="bg-muted inline-flex rounded-lg p-1"
          >
            {(
              [
                ['list', 'List', ListIcon],
                ['board', 'Board', KanbanIcon],
              ] as const
            ).map(([value, label, Icon]) => (
              <Button
                key={value}
                variant="ghost"
                size="sm"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cn(view === value && 'bg-background hover:bg-background shadow-sm')}
              >
                <Icon aria-hidden />
                {label}
              </Button>
            ))}
          </div>
        </div>
        <NewTaskForm />
        {/* Tabs get a row of their own: there is one per status. */}
        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 items-center gap-1">
            {board ? (
              <p className="text-muted-foreground text-sm">
                Drag a card by its handle to another column, or use its status menu.
              </p>
            ) : (
              <TaskFilters current={current} search={search} book={book} />
            )}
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
        {board ? (
          book.error && !book.loaded ? (
            <StatusesError retry={book.retry} />
          ) : (
            <TaskBoard search={search} sort={user.sortMode} />
          )
        ) : requested && book.error && !book.loaded ? (
          <StatusesError retry={book.retry} />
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

function StatusesError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="rounded-lg border px-6 py-10 text-center">
      <p className="font-medium">Couldn't load your statuses</p>
      <Button variant="outline" className="mt-4" onClick={retry}>
        Try again
      </Button>
    </div>
  )
}

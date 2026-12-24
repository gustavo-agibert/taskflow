import { CircleHelpIcon, KeyboardIcon, RefreshCwIcon, Settings2Icon, UndoIcon } from 'lucide-react'
import { type ReactNode, type RefObject, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import {
  AddTaskPicture,
  BoardPicture,
  DragPicture,
  HeaderPicture,
  MovesPicture,
  StatusesPicture,
} from './TourPictures'

const B = ({ children }: { children: ReactNode }) => (
  <b className="text-foreground font-medium">{children}</b>
)

function Extra({
  icon,
  children,
  className,
}: {
  icon: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <li className={cn('flex items-start gap-2.5 leading-[1.45]', className)}>
      <span className="text-foreground mt-0.5 [&_svg]:size-4">{icon}</span>
      <span>{children}</span>
    </li>
  )
}

const TOUR_STEPS: ReadonlyArray<{ title: string; body: ReactNode; picture: ReactNode }> = [
  {
    title: 'Welcome to TaskFlow',
    body: (
      <p>
        A task list that follows <B>your</B> workflow. You decide the steps a task goes through,
        then move tasks along them. This tour takes about a minute.
      </p>
    ),
    picture: <BoardPicture />,
  },
  {
    title: 'Make the workflow yours',
    body: (
      <p>
        Every task has a <B>status</B>. You start with To do, In progress and Done. Add your own,
        like “Review”, give it a color and say whether it counts as <B>open</B> or <B>done</B>. The{' '}
        <B>starred</B> ones are defaults: new tasks start in the open one, and the checkbox moves
        tasks to the done one. Find them under <B>Manage statuses</B>{' '}
        <Settings2Icon aria-hidden className="inline size-[13px] align-[-2px]" /> beside the
        filters.
      </p>
    ),
    picture: <StatusesPicture />,
  },
  {
    title: 'Choose which moves are allowed',
    body: (
      <p>
        Under <B>Allowed moves</B>, tick where a task in each status may go next. TaskFlow refuses
        any other move, on the list and the board. A new status starts with sensible moves, so you
        only untick what you don't want.
      </p>
    ),
    picture: <MovesPicture />,
  },
  {
    title: 'Add your tasks',
    body: (
      <p>
        Type a title in <B>Add a task…</B> and press Enter. Pick a priority and a due date, or open{' '}
        <B>Details</B> to add a description. New tasks start in your default open status.
      </p>
    ),
    picture: <AddTaskPicture />,
  },
  {
    title: 'Move tasks along',
    body: (
      <p>
        On the <B>list</B>, change a task's status from its menu, filter by status, search and sort.
        On the <B>board</B>, drag a card to another column. Ticking a task's <B>checkbox</B> sends
        it straight to Done, when that move is allowed.
      </p>
    ),
    picture: <DragPicture />,
  },
  {
    title: 'A few handy extras',
    body: (
      <ul className="mt-2 grid gap-2">
        {/* Like the header's shortcuts button: phones rarely have a keyboard. */}
        <Extra icon={<KeyboardIcon />} className="hidden sm:flex">
          Keyboard shortcuts: press <Kbd>n</Kbd> for a new task, <Kbd>b</Kbd> to switch views,{' '}
          <Kbd>?</Kbd> for the full list.
        </Extra>
        <Extra icon={<UndoIcon />}>
          Deleted something by mistake? Hit <B>Undo</B> in the message that pops up.
        </Extra>
        <Extra icon={<RefreshCwIcon />}>Changes show up live in your other tabs and devices.</Extra>
        <Extra icon={<CircleHelpIcon />}>
          Open this tour again any time from the <B>help</B> button at the top.
        </Extra>
      </ul>
    ),
    picture: <HeaderPicture />,
  },
]

// The welcome tour: a few steps over the task page. Opens by itself on a
// first visit (see TasksPage) and from the header's help button.
export function OnboardingTour({
  open,
  onOpenChange,
  returnFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Where focus goes on close (the help button), also when it opened by itself.
  returnFocus?: RefObject<HTMLElement | null>
}) {
  const [step, setStep] = useState(0)
  // Every opening starts from the first step (state reset during render,
  // React's way to "reset state when a prop changes").
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setStep(0)
  }
  const nextRef = useRef<HTMLButtonElement>(null)
  const last = TOUR_STEPS.length - 1
  const current = TOUR_STEPS[step]
  const close = () => onOpenChange(false)
  const go = (index: number) => {
    if (index > last) return close()
    setStep(Math.max(0, index))
    // Back disappears on the first step: don't leave focus on nothing.
    if (index <= 0) nextRef.current?.focus()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        initialFocus={nextRef}
        finalFocus={returnFocus}
        onKeyDown={(event) => {
          // Not inside a text field (none today), where arrows move the caret.
          if ((event.target as HTMLElement).closest('input, textarea, select')) return
          if (event.key === 'ArrowRight' && step < last) go(step + 1)
          else if (event.key === 'ArrowLeft') go(step - 1)
          else return
          event.preventDefault()
        }}
        className={cn(
          'w-[520px] gap-4 sm:max-w-[520px]',
          // On phones it sits at the bottom, like a sheet.
          'max-sm:top-auto max-sm:bottom-4 max-sm:translate-y-0',
          'max-h-[calc(100%-2rem)] overflow-y-auto motion-reduce:animate-none',
        )}
      >
        <div
          aria-hidden
          // Remounted per step, so each picture fades in.
          key={step}
          className="bg-muted grid h-40 place-items-center overflow-hidden rounded-lg sm:h-[188px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
        >
          <div className="max-sm:scale-[.82]">{current.picture}</div>
        </div>
        <div>
          <p className="text-muted-foreground mb-1 text-xs font-medium">
            Step {step + 1} of {TOUR_STEPS.length}
          </p>
          <DialogTitle className="mb-1.5 text-lg leading-snug font-semibold tracking-tight">
            {current.title}
          </DialogTitle>
          <DialogDescription render={<div />} className="text-sm leading-[1.55]">
            {current.body}
          </DialogDescription>
        </div>
        <div className="bg-muted/50 -mx-4 -mb-4 flex items-center justify-between gap-2 rounded-b-xl border-t px-4 py-3">
          <div role="group" aria-label="Tour steps" className="flex gap-1.5">
            {TOUR_STEPS.map((s, index) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Step ${index + 1}`}
                aria-current={index === step ? 'step' : undefined}
                // One Tab stop for the dots (the current one); the arrow keys
                // move between steps.
                tabIndex={index === step ? 0 : -1}
                onClick={() => go(index)}
                className={cn(
                  'touch-hit h-2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-all',
                  index === step ? 'bg-foreground w-5' : 'bg-border dark:bg-foreground/20 w-2',
                )}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {step < last && (
              <Button variant="ghost" onClick={close}>
                Skip
              </Button>
            )}
            {step > 0 && (
              <Button variant="outline" onClick={() => go(step - 1)}>
                Back
              </Button>
            )}
            <Button ref={nextRef} onClick={() => go(step + 1)}>
              {step === last ? 'Get started' : 'Next'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import { useQuery } from '@apollo/client/react'
import { ArrowDownIcon, ArrowUpIcon, Trash2Icon } from 'lucide-react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import type { StatusColor, StatusKind } from '@/gql/graphql'
import { friendlyErrorMessage } from '@/lib/errors'
import { TaskCountsQuery } from '../operations'
import { colorLabel, MAX_STATUSES, STATUS_COLORS, type Status, type StatusBook } from '../statuses'
import { type StatusResult, useStatusActions } from '../useStatusActions'
import { StatusDot } from './StatusDot'

// Runs a status action and reports a refusal (errors as data) or a
// failure. `quiet` names an error path the caller handles itself.
const STARTS_HERE = 'New tasks start here: choose another starting status first'
const LAST_DONE = 'Keep at least one done status, so tasks can be finished'

// Why a status's kind can't change and it can't be deleted, if so: every
// user keeps a starting status and at least one done status.
function lockedReason(status: Status, book: StatusBook) {
  if (status.isDefault) return STARTS_HERE
  if (status.kind === 'DONE' && book.statuses.filter((s) => s.kind === 'DONE').length === 1)
    return LAST_DONE
  return undefined
}

// Where new tasks start: any open status, picked by name (replaces the
// per-kind "default" stars; there is no default done status any more).
// Shows the choice at once and goes back to the saved one if the server
// refuses (the toast says why).
function StartingStatus({ book }: { book: StatusBook }) {
  const { updateStatus } = useStatusActions()
  const id = useId()
  const [pending, setPending] = useState<string | null>(null)
  const open = book.statuses.filter((s) => s.kind === 'OPEN')
  return (
    <div data-test="starting-status" className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor={id} className="font-medium">
        New tasks start in
      </label>
      <NativeSelect
        id={id}
        value={pending ?? book.defaultStatus?.id ?? ''}
        disabled={pending !== null}
        onChange={(e) => {
          const status = book.byId.get(e.target.value)
          if (!status) return
          setPending(status.id)
          void attempt(() => updateStatus(status, { isDefault: true })).finally(() =>
            setPending(null),
          )
        }}
      >
        {open.map((status) => (
          <option key={status.id} value={status.id}>
            {status.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}

async function attempt(run: () => Promise<StatusResult>, { quiet }: { quiet?: string } = {}) {
  try {
    const { errors } = await run()
    const shown = errors.filter((e) => !quiet || e.path?.[0] !== quiet)
    if (shown.length) toast.error(shown[0].message)
    return errors.length === 0 ? 'ok' : shown.length ? 'refused' : 'handled'
  } catch (error) {
    toast.error(`Couldn't save. ${friendlyErrorMessage(error)}`)
    return 'failed'
  }
}

const KINDS: { value: StatusKind; label: string }[] = [
  { value: 'OPEN', label: 'Open' },
  { value: 'DONE', label: 'Done' },
]

export function ManageStatusesDialog({
  open,
  onOpenChange,
  book,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  book: StatusBook
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Statuses</DialogTitle>
          <DialogDescription>Tasks in a done status count as completed.</DialogDescription>
        </DialogHeader>
        {open && <StartingStatus book={book} />}
        {open && (
          <>
            <StatusRows book={book} />
            <NewStatusForm full={book.statuses.length >= MAX_STATUSES} />
            <TransitionsGrid book={book} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function StatusRows({ book }: { book: StatusBook }) {
  const { updateStatus, moveStatus } = useStatusActions()
  const { data } = useQuery(TaskCountsQuery, { variables: { search: null } })
  const countOf = (status: Status) =>
    data?.statusCounts.find((c) => c.statusId === status.id)?.count ?? 0
  const { statuses } = book

  const move = (status: Status, by: -1 | 1) => void attempt(() => moveStatus(status.id, by))

  // Every task in the status becomes completed (or not) with it: say so.
  const changeKind = (status: Status, kind: StatusKind) => {
    const count = countOf(status)
    const effect = kind === 'DONE' ? 'completed' : 'not completed'
    if (
      count > 0 &&
      !window.confirm(
        `Make ${status.name} a ${kind === 'DONE' ? 'done' : 'open'} status? Its ${count} ${count === 1 ? 'task' : 'tasks'} will count as ${effect}.`,
      )
    )
      return
    void attempt(() => updateStatus(status, { kind }))
  }

  return (
    <section aria-labelledby="statuses-list">
      <h3 id="statuses-list" className="sr-only">
        Your statuses
      </h3>
      <ul className="space-y-2">
        {statuses.map((status, index) => (
          // Phones: order and name on one line, the settings below it.
          <li
            key={status.id}
            data-test="status-row"
            className="flex flex-wrap items-center gap-x-2 gap-y-1.5 max-sm:border-b max-sm:pb-3 max-sm:last:border-b-0"
          >
            <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-auto">
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${status.name} up`}
                  disabled={index === 0}
                  onClick={() => move(status, -1)}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Move ${status.name} down`}
                  disabled={index === statuses.length - 1}
                  onClick={() => move(status, 1)}
                >
                  <ArrowDownIcon />
                </Button>
              </div>
              <StatusDot status={status} />
              {/* Keyed by name: a rename made elsewhere resets the field, so
                leaving it can't save the old name back. */}
              <NameInput key={status.name} status={status} />
            </div>
            <div className="flex items-center gap-2 max-sm:pl-16">
              <NativeSelect
                aria-label={`Color of ${status.name}`}
                value={status.color}
                onChange={(e) =>
                  void attempt(() => updateStatus(status, { color: e.target.value as StatusColor }))
                }
              >
                {STATUS_COLORS.map((color) => (
                  <option key={color} value={color}>
                    {colorLabel(color)}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={`Kind of ${status.name}`}
                value={status.kind}
                disabled={!!lockedReason(status, book)}
                title={lockedReason(status, book)}
                onChange={(e) => changeKind(status, e.target.value as StatusKind)}
              >
                {KINDS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <DeleteStatus status={status} book={book} count={countOf(status)} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function NameInput({ status }: { status: Status }) {
  const { updateStatus } = useStatusActions()
  const [name, setName] = useState(status.name)
  const save = async () => {
    const trimmed = name.trim()
    if (trimmed === status.name) return setName(status.name)
    if ((await attempt(() => updateStatus(status, { name: trimmed }))) !== 'ok')
      setName(status.name)
  }
  return (
    <Input
      aria-label={`Name of ${status.name}`}
      value={name}
      maxLength={50}
      className="h-8 w-40 flex-1"
      onChange={(e) => setName(e.target.value)}
      onBlur={() => void save()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape' && name !== status.name) {
          e.stopPropagation() // undo the edit, keep the dialog open
          setName(status.name)
        }
      }}
    />
  )
}

// Deleting an empty status is immediate. One with tasks asks where they
// go first (any other status: the user chooses, whatever the transitions).
// The server asks too when it holds deleted tasks this tab can't count.
function DeleteStatus({
  status,
  book,
  count,
}: {
  status: Status
  book: StatusBook
  count: number
}) {
  const { deleteStatus } = useStatusActions()
  const others = book.statuses.filter((s) => s.id !== status.id)
  const [asking, setAsking] = useState(false)
  const [chosen, setChosen] = useState('')
  // Still valid if statuses changed meanwhile (e.g. in another tab).
  const target = others.some((s) => s.id === chosen) ? chosen : (others[0]?.id ?? '')

  const locked = lockedReason(status, book)
  const label = status.isDefault
    ? `${status.name} is where new tasks start and can't be deleted`
    : locked
      ? `${status.name} is your only done status and can't be deleted`
      : `Delete ${status.name}`

  if (!asking) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={locked}
        disabled={!!locked}
        onClick={() => {
          if (count > 0) return setAsking(true)
          void attempt(() => deleteStatus(status), { quiet: 'moveTasksTo' }).then(
            (result) => result === 'handled' && setAsking(true),
          )
        }}
      >
        <Trash2Icon />
      </Button>
    )
  }

  return (
    <div
      role="group"
      aria-label={`Delete ${status.name}`}
      className="flex w-full flex-wrap items-center gap-2 pl-16 text-sm"
    >
      <span>
        {count > 0
          ? `Move its ${count} ${count === 1 ? 'task' : 'tasks'} to`
          : 'Move its deleted tasks (kept for Undo) to'}
      </span>
      <NativeSelect
        aria-label={`Move tasks from ${status.name} to`}
        value={target}
        onChange={(e) => setChosen(e.target.value)}
      >
        {others.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </NativeSelect>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => void attempt(() => deleteStatus(status, target))}
      >
        Delete {status.name}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </div>
  )
}

function NewStatusForm({ full }: { full: boolean }) {
  const { createStatus } = useStatusActions()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<StatusKind>('OPEN')
  const [color, setColor] = useState<StatusColor>('SLATE')

  return (
    <form
      aria-label="New status"
      className="flex flex-wrap items-center gap-2 border-t pt-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        void attempt(() => createStatus(name.trim(), kind, color)).then(
          (result) => result === 'ok' && setName(''),
        )
      }}
    >
      <Input
        aria-label="New status name"
        placeholder="Add a status…"
        value={name}
        maxLength={50}
        className="h-8 w-40 flex-1 max-sm:basis-full"
        onChange={(e) => setName(e.target.value)}
      />
      <NativeSelect
        aria-label="New status color"
        value={color}
        onChange={(e) => setColor(e.target.value as StatusColor)}
      >
        {STATUS_COLORS.map((c) => (
          <option key={c} value={c}>
            {colorLabel(c)}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label="New status kind"
        value={kind}
        onChange={(e) => setKind(e.target.value as StatusKind)}
      >
        {KINDS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </NativeSelect>
      <Button type="submit" size="sm" disabled={full || !name.trim()}>
        Add status
      </Button>
      {full && (
        <p className="text-muted-foreground w-full text-sm">
          You have the most statuses allowed ({MAX_STATUSES}). Delete one to add another.
        </p>
      )}
    </form>
  )
}

// Rows are where a task is, columns where it may go. Each box is one
// allowed, one-way move.
function TransitionsGrid({ book }: { book: StatusBook }) {
  const { setTransition } = useStatusActions()
  const { statuses } = book

  const toggle = (from: Status, to: Status, allowed: boolean) =>
    void attempt(() => setTransition(from.id, to.id, allowed))

  return (
    <section aria-labelledby="transitions-title" className="space-y-2 border-t pt-4">
      <h3 id="transitions-title" className="text-sm font-medium">
        Allowed moves
      </h3>
      <p className="text-muted-foreground text-sm">
        Tick where a task in each row's status may move to.
      </p>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th scope="col" className="pr-3 text-left font-normal">
                <span className="sr-only">From</span>
              </th>
              {statuses.map((to) => (
                <th key={to.id} scope="col" className="px-2 pb-2 text-center font-medium">
                  {to.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {statuses.map((from) => (
              <tr key={from.id}>
                <th scope="row" className="pr-3 text-left font-medium whitespace-nowrap">
                  {from.name} →
                </th>
                {statuses.map((to) => {
                  const allowed = from.nextStatuses.some((n) => n.id === to.id)
                  return (
                    <td key={to.id} className="px-2 py-1 text-center">
                      {from.id === to.id ? (
                        <span className="text-muted-foreground" aria-hidden>
                          –
                        </span>
                      ) : (
                        <Checkbox
                          checked={allowed}
                          aria-label={`Allow moving from ${from.name} to ${to.name}`}
                          onCheckedChange={(checked) => toggle(from, to, checked === true)}
                        />
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

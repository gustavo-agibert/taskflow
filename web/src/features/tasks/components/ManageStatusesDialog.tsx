import { useQuery } from '@apollo/client/react'
import { ArrowDownIcon, ArrowUpIcon, StarIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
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
import { cn } from '@/lib/utils'
import { TaskCountsQuery } from '../operations'
import { colorLabel, STATUS_COLORS, type Status, type StatusBook } from '../statuses'
import { useStatusActions } from '../useStatusActions'
import { StatusDot } from './StatusDot'

type Result = { errors: { message: string }[] }

// Runs a status action and reports a refusal (errors as data) or a failure.
async function attempt(run: () => Promise<Result>) {
  try {
    const { errors } = await run()
    if (errors.length) toast.error(errors[0].message)
    return errors.length === 0
  } catch (error) {
    toast.error(`Couldn't save. ${friendlyErrorMessage(error)}`)
    return false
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
          <DialogDescription>
            Tasks in a done status count as completed. New tasks start in the default open status;
            the checkbox moves a task to the default done status and back.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <>
            <StatusRows book={book} />
            <NewStatusForm />
            <TransitionsGrid book={book} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function StatusRows({ book }: { book: StatusBook }) {
  const { updateStatus, reorderStatuses } = useStatusActions()
  const { statuses } = book

  const move = (index: number, by: -1 | 1) => {
    const ids = statuses.map((s) => s.id)
    ;[ids[index], ids[index + by]] = [ids[index + by], ids[index]]
    void attempt(() => reorderStatuses(ids))
  }

  return (
    <section aria-labelledby="statuses-list">
      <h3 id="statuses-list" className="sr-only">
        Your statuses
      </h3>
      <ul className="space-y-2">
        {statuses.map((status, index) => (
          <li key={status.id} data-test="status-row" className="flex flex-wrap items-center gap-2">
            <div className="flex">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${status.name} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUpIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Move ${status.name} down`}
                disabled={index === statuses.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDownIcon />
              </Button>
            </div>
            <StatusDot status={status} />
            <NameInput status={status} />
            <NativeSelect
              aria-label={`Colour of ${status.name}`}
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
              disabled={status.isDefault}
              title={status.isDefault ? 'Make another status the default first' : undefined}
              onChange={(e) =>
                void attempt(() => updateStatus(status, { kind: e.target.value as StatusKind }))
              }
            >
              {KINDS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-pressed={status.isDefault}
              aria-label={
                status.isDefault
                  ? `${status.name} is the default ${status.kind === 'DONE' ? 'done' : 'open'} status`
                  : `Make ${status.name} the default ${status.kind === 'DONE' ? 'done' : 'open'} status`
              }
              disabled={status.isDefault}
              onClick={() => void attempt(() => updateStatus(status, { isDefault: true }))}
            >
              <StarIcon className={cn(status.isDefault && 'fill-current text-amber-500')} />
            </Button>
            <DeleteStatus status={status} book={book} />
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
    if (!(await attempt(() => updateStatus(status, { name: trimmed })))) setName(status.name)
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
function DeleteStatus({ status, book }: { status: Status; book: StatusBook }) {
  const { deleteStatus } = useStatusActions()
  const { data } = useQuery(TaskCountsQuery, { variables: { search: null } })
  const count = data?.statusCounts.find((c) => c.statusId === status.id)?.count ?? 0
  const others = book.statuses.filter((s) => s.id !== status.id)
  const [asking, setAsking] = useState(false)
  const [target, setTarget] = useState(others[0]?.id ?? '')

  const label = status.isDefault
    ? `${status.name} is a default status and can't be deleted`
    : `Delete ${status.name}`

  if (!asking) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={status.isDefault ? 'Make another status the default first' : undefined}
        disabled={status.isDefault}
        onClick={() => {
          if (count > 0) return setAsking(true)
          // The server asks too if it holds deleted tasks we can't see.
          void attempt(() => deleteStatus(status)).then((ok) => ok || setAsking(true))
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
      className="flex w-full items-center gap-2 pl-16 text-sm"
    >
      <span>
        Move its {count} {count === 1 ? 'task' : 'tasks'} to
      </span>
      <NativeSelect
        aria-label={`Move tasks from ${status.name} to`}
        value={target}
        onChange={(e) => setTarget(e.target.value)}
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

function NewStatusForm() {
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
        void attempt(() => createStatus(name.trim(), kind, color)).then((ok) => ok && setName(''))
      }}
    >
      <Input
        aria-label="New status name"
        placeholder="Add a status…"
        value={name}
        maxLength={50}
        className="h-8 w-40 flex-1"
        onChange={(e) => setName(e.target.value)}
      />
      <NativeSelect
        aria-label="New status colour"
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
      <Button type="submit" size="sm" disabled={!name.trim()}>
        Add status
      </Button>
    </form>
  )
}

// Rows are where a task is, columns where it may go. Each box is one
// allowed, one-way move.
function TransitionsGrid({ book }: { book: StatusBook }) {
  const { setStatusTransitions } = useStatusActions()
  const { statuses } = book

  const toggle = (from: Status, to: Status, allowed: boolean) => {
    const ids = from.nextStatuses.map((n) => n.id).filter((id) => id !== to.id)
    void attempt(() => setStatusTransitions(from, allowed ? [...ids, to.id] : ids))
  }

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

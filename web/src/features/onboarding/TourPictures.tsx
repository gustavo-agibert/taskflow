import { CheckIcon, CircleHelpIcon, KeyboardIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StatusColor } from '@/gql/graphql'
import { cn } from '@/lib/utils'
import { PRIORITY_STYLES } from '../tasks/priorityStyles'
import { STATUS_DOT } from '../tasks/statuses'

// Small miniatures of the app's own UI, one per tour step. Decorative: the
// step's text says everything (the picture box is aria-hidden).

function Dot({ color }: { color: StatusColor }) {
  return <span className={cn('inline-block size-[7px] shrink-0 rounded-full', STATUS_DOT[color])} />
}

function Box({
  checked,
  ringed,
  className,
}: {
  checked?: boolean
  ringed?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'grid size-[11px] shrink-0 place-items-center rounded-[3px] border',
        checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
        ringed && 'ring-offset-popover ring-2 ring-blue-500 ring-offset-2',
        className,
      )}
    >
      {checked && <CheckIcon className="size-[9px]" strokeWidth={4} />}
    </span>
  )
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'bg-background flex items-center gap-1.5 rounded-md border px-1.5 py-[5px] text-[11px] leading-tight',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Column({
  color,
  name,
  children,
  className,
}: {
  color: StatusColor
  name: string
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('bg-card grid w-28 content-start gap-[5px] rounded-lg border p-1.5', className)}
    >
      <div className="mb-0.5 flex items-center gap-[5px] text-[11px] font-semibold">
        <Dot color={color} />
        {name}
      </div>
      {children}
    </div>
  )
}

function Mini({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('bg-card rounded-lg border text-xs shadow-xs', className)}>{children}</div>
  )
}

function Priority({ children }: { children: ReactNode }) {
  return (
    <span className={cn('rounded-full border px-2 text-[11px]', PRIORITY_STYLES.MEDIUM)}>
      {children}
    </span>
  )
}

const Done = (
  <Column color="GREEN" name="Done">
    <Card>
      <Box checked />
      <s className="text-muted-foreground">Water plants</s>
    </Card>
  </Column>
)

export function BoardPicture() {
  return (
    <div className="flex items-start gap-2">
      <Column color="SLATE" name="To do">
        <Card>
          <Box />
          Plan the week
        </Card>
        <Card>
          <Box />
          Call the plumber
        </Card>
      </Column>
      <Column color="BLUE" name="In progress">
        <Card>
          <Box />
          Renew passport
        </Card>
      </Column>
      {Done}
    </div>
  )
}

function StatusRow({
  color,
  name,
  kind,
  isNew,
}: {
  color: StatusColor
  name: string
  kind: string
  isNew?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-1.5',
        isNew && 'bg-muted -mx-1 rounded-[5px] px-1 py-[3px]',
      )}
    >
      <Dot color={color} />
      <span className="flex-1">{name}</span>
      {isNew && (
        <span className="rounded-full bg-blue-500 px-1.5 text-[10px] font-semibold text-white">
          New
        </span>
      )}
      <span className="text-muted-foreground">{kind}</span>
    </div>
  )
}

export function StatusesPicture() {
  return (
    <Mini className="grid w-[250px] gap-1.5 p-2">
      <StatusRow color="SLATE" name="To do" kind="Open ★" />
      <StatusRow color="BLUE" name="In progress" kind="Open" />
      <StatusRow color="VIOLET" name="Review" kind="Open" isNew />
      <StatusRow color="GREEN" name="Done" kind="Done ★" />
    </Mini>
  )
}

export function MovesPicture() {
  const none = <td className="text-muted-foreground">–</td>
  const on = (
    <td>
      <Box checked className="mx-auto size-[13px]" />
    </td>
  )
  return (
    <Mini className="px-1.5 py-2">
      <table className="text-center text-[11px] [&_td]:px-[7px] [&_td]:py-[3px] [&_td:first-child]:text-left [&_td:first-child]:font-medium [&_td:first-child]:whitespace-nowrap [&_th]:px-[7px] [&_th]:py-[3px] [&_th]:font-semibold">
        <thead>
          <tr>
            <th />
            <th>To do</th>
            <th>In progress</th>
            <th>Done</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>To do →</td>
            {none}
            {on}
            {on}
          </tr>
          <tr>
            <td>In progress →</td>
            {on}
            {none}
            {on}
          </tr>
          <tr>
            <td>Done →</td>
            {on}
            <td>
              <Box ringed className="mx-auto size-[13px]" />
            </td>
            {none}
          </tr>
        </tbody>
      </table>
      <div className="text-muted-foreground mt-1 text-center text-[11px]">
        Done can't jump back to In progress
      </div>
    </Mini>
  )
}

export function AddTaskPicture() {
  return (
    <div className="grid w-[280px] gap-2">
      <Mini className="flex items-center gap-1.5 p-1.5">
        <span className="flex-1 px-1">
          Book the dentist
          <span className="border-foreground ml-px border-l-[1.5px]" />
        </span>
        <Priority>Medium</Priority>
        <span className="bg-primary text-primary-foreground inline-flex h-[22px] items-center rounded-md px-2 text-[11px] font-medium">
          + Add
        </span>
      </Mini>
      <Mini className="flex gap-2 p-2">
        <Box className="mt-0.5 size-3.5" />
        <div>
          <div>Book the dentist</div>
          <div className="text-muted-foreground text-[11px]">Ask about Saturday slots</div>
          <div className="mt-[5px] flex items-center gap-[5px]">
            <span className="inline-flex items-center gap-[5px] rounded-md border px-[7px] text-[11px] font-medium">
              <Dot color="SLATE" />
              To do
            </span>
            <Priority>Medium</Priority>
            <span className="text-muted-foreground text-[11px]">Due Fri</span>
          </div>
        </div>
      </Mini>
    </div>
  )
}

export function DragPicture() {
  return (
    <div className="flex items-start gap-2">
      <Column color="SLATE" name="To do">
        <Card>
          <Box />
          Plan the week
        </Card>
        <Card className="border-dashed opacity-45">
          <Box />
          Call the plumber
        </Card>
      </Column>
      <Column
        color="BLUE"
        name="In progress"
        className="outline-2 -outline-offset-2 outline-blue-500/60 outline-dashed"
      >
        <Card className="translate-x-2 -translate-y-1 -rotate-3 shadow-[0_8px_18px_-6px_#0005]">
          <Box />
          Call the plumber
        </Card>
      </Column>
      {Done}
    </div>
  )
}

export function HeaderPicture() {
  return (
    <Mini className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
      <span className="mr-6 font-semibold">TaskFlow</span>
      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
        <span className="size-[7px] rounded-full bg-emerald-500" />
        Live
      </span>
      <span className="ring-offset-card grid size-7 place-items-center rounded-[7px] ring-2 ring-blue-500 ring-offset-2">
        <CircleHelpIcon className="size-4" />
      </span>
      <KeyboardIcon className="text-muted-foreground size-4" />
      <span className="inline-flex h-[26px] items-center rounded-lg border px-2.5 text-xs font-medium">
        Sign out
      </span>
    </Mini>
  )
}

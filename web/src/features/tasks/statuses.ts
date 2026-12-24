import { useQuery } from '@apollo/client/react'
import { createContext, createElement, type ReactNode, useContext, useMemo } from 'react'
import type { StatusColor, StatusFieldsFragment } from '@/gql/graphql'
import { StatusesQuery } from './operations'

export type Status = StatusFieldsFragment

// Tailwind classes per palette colour, spelled out so Tailwind can see them.
export const STATUS_DOT: Record<StatusColor, string> = {
  SLATE: 'bg-slate-500',
  GRAY: 'bg-gray-500',
  RED: 'bg-red-500',
  ORANGE: 'bg-orange-500',
  AMBER: 'bg-amber-500',
  YELLOW: 'bg-yellow-400',
  GREEN: 'bg-green-500',
  TEAL: 'bg-teal-500',
  BLUE: 'bg-blue-500',
  INDIGO: 'bg-indigo-500',
  VIOLET: 'bg-violet-500',
  PINK: 'bg-pink-500',
}

// Mirrors the API's Status::MAX_PER_USER.
export const MAX_STATUSES = 20

export const STATUS_COLORS = Object.keys(STATUS_DOT) as StatusColor[]

export const colorLabel = (color: StatusColor) => color.charAt(0) + color.slice(1).toLowerCase()

export type StatusBook = {
  statuses: Status[]
  byId: Map<string, Status>
  defaultOpen?: Status
  defaultDone?: Status
  loaded: boolean
  // Set when the statuses couldn't be loaded; retry() asks again.
  error?: Error
  retry: () => void
}

const StatusBookContext = createContext<StatusBook | null>(null)

// The user's statuses, in their order, with lookups. Loaded once for the
// page (one watcher, not one per task row) and kept fresh by status
// mutations, which return the whole list, and by StatusEvents.
export function StatusBookProvider({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useQuery(StatusesQuery)
  const book = useMemo<StatusBook>(() => {
    const statuses = data?.statuses ?? []
    return {
      statuses,
      byId: new Map(statuses.map((status) => [status.id, status])),
      defaultOpen: statuses.find((s) => s.kind === 'OPEN' && s.isDefault),
      defaultDone: statuses.find((s) => s.kind === 'DONE' && s.isDefault),
      loaded: !!data,
      error,
      retry: () => void refetch().catch(() => {}),
    }
  }, [data, error, refetch])
  return createElement(StatusBookContext.Provider, { value: book }, children)
}

export function useStatuses(): StatusBook {
  const book = useContext(StatusBookContext)
  if (!book) throw new Error('useStatuses needs a StatusBookProvider')
  return book
}

export const canMove = (from: Status | undefined, to: Status | undefined) =>
  !!from && !!to && (from.id === to.id || from.nextStatuses.some((next) => next.id === to.id))

// What dropping a card on a column does: nothing (no column, or its own),
// a move, or a refusal, with the message to show for it.
export type Drop =
  { kind: 'none' } | { kind: 'move'; target: Status } | { kind: 'refused'; message: string }

export function dropOutcome(current: Status | undefined, target: Status | undefined): Drop {
  if (!target || target.id === current?.id) return { kind: 'none' }
  if (canMove(current, target)) return { kind: 'move', target }
  return {
    kind: 'refused',
    message: `A task in ${current?.name ?? 'this status'} can't move to ${target.name}.`,
  }
}

// Where the checkbox would take a task in `current`: the default done
// status, or back to the default open one. Undefined when that move isn't
// allowed, and then the checkbox is hidden.
export function checkboxTarget(book: StatusBook, current: Status | undefined) {
  if (!current) return undefined
  const target = current.kind === 'DONE' ? book.defaultOpen : book.defaultDone
  return canMove(current, target) ? target : undefined
}

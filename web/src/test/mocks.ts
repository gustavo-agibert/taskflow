import type { MockLink } from '@apollo/client/testing'
import { MeQuery } from '@/features/auth/operations'
import { StatusesQuery } from '@/features/tasks/operations'

export const user = {
  __typename: 'User' as const,
  id: 'VXNlci0x',
  emailAddress: 'ada@example.com',
  sortMode: 'NEWEST' as const,
  // Existing tests are about other things: the welcome tour stays closed.
  onboarded: true,
}

export const signedOut: MockLink.MockedResponse = {
  request: { query: MeQuery },
  result: { data: { me: null } },
}
export const signedIn: MockLink.MockedResponse = {
  request: { query: MeQuery },
  result: { data: { me: user } },
}

// The default statuses every user starts with (see the API's Status::DEFAULTS).
const status = (
  id: string,
  name: string,
  kind: 'OPEN' | 'DONE',
  color: 'SLATE' | 'BLUE' | 'GREEN',
  position: number,
  isDefault: boolean,
  next: string[],
) => ({
  __typename: 'Status' as const,
  id,
  name,
  kind,
  color,
  position,
  isDefault,
  nextStatuses: next.map((nextId) => ({ __typename: 'Status' as const, id: nextId })),
})

export const TODO = 'S-todo'
export const DOING = 'S-doing'
export const DONE = 'S-done'

export const defaultStatuses = [
  status(TODO, 'To do', 'OPEN', 'SLATE', 0, true, [DOING, DONE]),
  status(DOING, 'In progress', 'OPEN', 'BLUE', 1, false, [TODO, DONE]),
  status(DONE, 'Done', 'DONE', 'GREEN', 2, false, [TODO]),
]

export const statusesMock = (statuses = defaultStatuses): MockLink.MockedResponse => ({
  request: { query: StatusesQuery },
  result: { data: { statuses } },
  maxUsageCount: Number.POSITIVE_INFINITY,
})

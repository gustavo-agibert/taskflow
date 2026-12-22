import type { MockLink } from '@apollo/client/testing'
import { MeQuery } from '@/features/auth/operations'

export const user = {
  __typename: 'User' as const,
  id: 'VXNlci0x',
  emailAddress: 'ada@example.com',
  sortMode: 'NEWEST' as const,
}

export const signedOut: MockLink.MockedResponse = {
  request: { query: MeQuery },
  result: { data: { me: null } },
}
export const signedIn: MockLink.MockedResponse = {
  request: { query: MeQuery },
  result: { data: { me: user } },
}

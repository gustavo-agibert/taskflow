import type { MockLink } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing/react'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { routes } from '@/app/routes'
import {
  StatusEventsSubscription,
  StatusesQuery,
  TaskEventsSubscription,
} from '@/features/tasks/operations'
import { statusesMock } from './mocks'
import { createCache } from '@/lib/apollo'

type Entry = string | { pathname: string; state?: unknown }

// Renders the real route tree at `path` with mocked GraphQL responses and
// the app's real cache policies.
// The live-updates subscriptions stay open and silent unless a test sends
// events itself (live: true).
const quiet = (query: typeof TaskEventsSubscription | typeof StatusEventsSubscription) => ({
  request: { query },
  delay: Infinity,
  maxUsageCount: Number.POSITIVE_INFINITY,
})
const quietLiveSync: MockLink.MockedResponse[] = [
  quiet(TaskEventsSubscription),
  quiet(StatusEventsSubscription),
]

// In live tests, whichever subscription a test doesn't drive stays quiet.
const withQuiet = (mocks: MockLink.MockedResponse[]) => [
  ...mocks,
  ...quietLiveSync.filter(
    (quietOne) => !mocks.some((m) => m.request.query === quietOne.request.query),
  ),
]

// The default statuses, unless a test brings its own.
const withStatuses = (mocks: MockLink.MockedResponse[]) =>
  mocks.some((m) => m.request.query === StatusesQuery) ? mocks : [...mocks, statusesMock()]

export function renderApp(path: Entry, mocks: MockLink.MockedResponse[], { live = false } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <MockedProvider
      mocks={withStatuses(live ? withQuiet(mocks) : [...mocks, ...quietLiveSync])}
      cache={createCache()}
    >
      <>
        <RouterProvider router={router} />
        <Toaster />
      </>
    </MockedProvider>,
  )
  return { ...utils, router }
}

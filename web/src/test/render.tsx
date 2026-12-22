import type { MockLink } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing/react'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { routes } from '@/app/routes'
import { TaskEventsSubscription } from '@/features/tasks/operations'
import { createCache } from '@/lib/apollo'

type Entry = string | { pathname: string; state?: unknown }

// Renders the real route tree at `path` with mocked GraphQL responses and
// the app's real cache policies.
// The live-updates subscription stays open and silent unless a test sends
// events itself.
const quietLiveSync: MockLink.MockedResponse = {
  request: { query: TaskEventsSubscription },
  delay: Infinity,
  maxUsageCount: Number.POSITIVE_INFINITY,
}

export function renderApp(path: Entry, mocks: MockLink.MockedResponse[], { live = false } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <MockedProvider mocks={live ? mocks : [...mocks, quietLiveSync]} cache={createCache()}>
      <>
        <RouterProvider router={router} />
        <Toaster />
      </>
    </MockedProvider>,
  )
  return { ...utils, router }
}

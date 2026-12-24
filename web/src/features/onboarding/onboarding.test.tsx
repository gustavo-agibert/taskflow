import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { renderApp } from '@/test/render'
import { DOING, DONE, signedIn, TODO, user } from '@/test/mocks'
import { CompleteOnboardingMutation, MeQuery } from '@/features/auth/operations'
import { TaskCountsQuery, TasksQuery } from '@/features/tasks/operations'

const emptyList: MockLink.MockedResponse = {
  request: {
    query: TasksQuery,
    variables: { statusId: null, search: null, sort: 'NEWEST', first: 25 },
  },
  result: {
    data: {
      tasks: {
        __typename: 'TaskConnection',
        edges: [],
        pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
      },
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
}
const counts: MockLink.MockedResponse = {
  request: { query: TaskCountsQuery, variables: { search: null } },
  result: {
    data: {
      statusCounts: [TODO, DOING, DONE].map((statusId) => ({
        __typename: 'StatusCount',
        statusId,
        count: 0,
      })),
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
}

const newUser: MockLink.MockedResponse = {
  request: { query: MeQuery },
  result: { data: { me: { ...user, onboarded: false } } },
}

function completeMock() {
  const result = vi.fn(() => ({
    data: {
      completeOnboarding: {
        __typename: 'CompleteOnboardingPayload' as const,
        user: { __typename: 'User' as const, id: user.id, onboarded: true },
        errors: [],
      },
    },
  }))
  return { mock: { request: { query: CompleteOnboardingMutation }, result }, result }
}

const tour = () => screen.getByRole('dialog')
const button = (name: string) => within(tour()).getByRole('button', { name })

describe('onboarding tour', () => {
  it('opens for a viewer who has not seen it, and marks it as seen', async () => {
    const complete = completeMock()
    const { router } = renderApp('/tasks', [newUser, emptyList, counts, complete.mock])

    expect(await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })).toBeVisible()
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument()
    await waitFor(() => expect(complete.result).toHaveBeenCalledTimes(1))
    // Focus starts on Next; there is no Back on the first step.
    await waitFor(() => expect(button('Next')).toHaveFocus())
    expect(within(tour()).queryByRole('button', { name: 'Back' })).not.toBeInTheDocument()

    // The cache now says it was seen: the page mounting again (here via the
    // signed-in redirect from /sign-in) doesn't bring it back.
    await userEvent.click(button('Skip'))
    await act(() => router.navigate('/sign-in'))
    await screen.findByRole('heading', { name: 'Tasks' })
    expect(router.state.location.pathname).toBe('/tasks')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(complete.result).toHaveBeenCalledTimes(1)
  })

  it('does not open for a viewer who has seen it', async () => {
    const complete = completeMock()
    renderApp('/tasks', [signedIn, emptyList, counts, complete.mock])

    await screen.findByRole('heading', { name: 'Tasks' })
    await screen.findByText('No tasks yet')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(complete.result).not.toHaveBeenCalled()
  })

  it('steps with Next, Back, the dots and the arrow keys, and ends with Get started', async () => {
    const userEvents = userEvent.setup()
    renderApp('/tasks', [newUser, emptyList, counts, completeMock().mock])
    await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })

    await userEvents.click(button('Next'))
    expect(tour()).toHaveAccessibleName('Make the workflow yours')
    expect(screen.getByText('Step 2 of 6')).toBeInTheDocument()
    expect(button('Step 2')).toHaveAttribute('aria-current', 'step')
    expect(button('Step 1')).not.toHaveAttribute('aria-current')

    await userEvents.click(button('Back'))
    expect(tour()).toHaveAccessibleName('Welcome to TaskFlow')

    await userEvents.click(button('Step 5'))
    expect(tour()).toHaveAccessibleName('Move tasks along')
    await userEvents.keyboard('{ArrowLeft}')
    expect(tour()).toHaveAccessibleName('Add your tasks')
    await userEvents.keyboard('{ArrowRight}{ArrowRight}')
    expect(tour()).toHaveAccessibleName('A few handy extras')
    // The last step: no Skip, and Next becomes Get started.
    expect(within(tour()).queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()
    expect(within(tour()).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument()
    await userEvents.click(button('Get started'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('closes with Skip and with Esc, and focus returns to the help button', async () => {
    const userEvents = userEvent.setup()
    renderApp('/tasks', [newUser, emptyList, counts, completeMock().mock])
    await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })

    await userEvents.click(button('Skip'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const help = screen.getByRole('button', { name: 'Help and tour' })
    await waitFor(() => expect(help).toHaveFocus())

    // The help button reopens it, from the first step.
    await userEvents.click(help)
    expect(await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })).toBeVisible()
    await userEvents.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('reopens from the help button for an onboarded viewer, without the mutation', async () => {
    const userEvents = userEvent.setup()
    const complete = completeMock()
    renderApp('/tasks', [signedIn, emptyList, counts, complete.mock])

    await userEvents.click(await screen.findByRole('button', { name: 'Help and tour' }))
    expect(await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })).toBeVisible()
    await userEvents.click(button('Next'))
    await userEvents.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Each opening starts again at step 1.
    await userEvents.click(screen.getByRole('button', { name: 'Help and tour' }))
    expect(await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })).toBeVisible()
    expect(complete.result).not.toHaveBeenCalled()
  })

  it('opens from the keyboard shortcuts dialog', async () => {
    const userEvents = userEvent.setup()
    renderApp('/tasks', [signedIn, emptyList, counts])

    await userEvents.click(await screen.findByRole('button', { name: 'Keyboard shortcuts' }))
    await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    await userEvents.click(screen.getByRole('button', { name: 'Take the tour' }))

    expect(await screen.findByRole('dialog', { name: 'Welcome to TaskFlow' })).toBeVisible()
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument(),
    )
  })
})

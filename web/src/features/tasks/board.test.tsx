import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { renderApp } from '@/test/render'
import { DOING, DONE, signedIn, TODO } from '@/test/mocks'
import { ChangeTaskStatusMutation, TaskCountsQuery, TasksQuery } from './operations'

const task = (id: string, title: string, statusId = TODO) => ({
  __typename: 'Task' as const,
  id,
  title,
  description: null,
  priority: 'MEDIUM',
  dueOn: null,
  completed: statusId === DONE,
  completedAt: statusId === DONE ? '2026-12-22T10:00:00Z' : null,
  overdue: false,
  position: 1,
  createdAt: '2026-12-20T10:00:00Z',
  status: { __typename: 'Status' as const, id: statusId },
})

const listMock = (statusId: string | null, tasks: ReturnType<typeof task>[]) => ({
  request: { query: TasksQuery, variables: { statusId, search: null, sort: 'NEWEST', first: 25 } },
  result: {
    data: {
      tasks: {
        __typename: 'TaskConnection',
        edges: tasks.map((node) => ({ __typename: 'TaskEdge', cursor: `c-${node.id}`, node })),
        pageInfo: { __typename: 'PageInfo', hasNextPage: false, endCursor: null },
      },
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
})

const counts: MockLink.MockedResponse = {
  request: { query: TaskCountsQuery, variables: { search: null } },
  result: {
    data: {
      statusCounts: [
        [TODO, 1],
        [DOING, 1],
        [DONE, 1],
      ].map(([statusId, count]) => ({ __typename: 'StatusCount', statusId, count })),
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
}

const columns = [
  listMock(TODO, [task('1', 'Buy milk')]),
  listMock(DOING, [task('2', 'Walk dog', DOING)]),
  listMock(DONE, [task('3', 'Pay rent', DONE)]),
]

const board = () => within(screen.getByRole('region', { name: 'Board' }))
const column = (name: string) => within(board().getByRole('region', { name }))
const columnLoaded = async (name: string) =>
  within(
    await within(await screen.findByRole('region', { name: 'Board' })).findByRole('region', {
      name,
    }),
  )

describe('board view', () => {
  it('switches between list and board, in the URL and with b', async () => {
    const { router } = renderApp('/tasks', [
      signedIn,
      counts,
      listMock(null, [task('1', 'Buy milk')]),
      ...columns,
    ])
    await screen.findByRole('link', { name: /Done/ })

    await userEvent.click(screen.getByRole('button', { name: 'Board' }))
    expect(router.state.location.search).toBe('?view=board')
    expect(screen.getByRole('button', { name: 'Board' })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByRole('region', { name: 'Board' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Filter tasks' })).not.toBeInTheDocument()

    await userEvent.keyboard('b')
    expect(router.state.location.search).toBe('')
    expect(await screen.findByRole('navigation', { name: 'Filter tasks' })).toBeInTheDocument()
  })

  it('drops the status filter when opening the board', async () => {
    const { router } = renderApp(`/tasks?status=${TODO}`, [
      signedIn,
      counts,
      listMock(TODO, [task('1', 'Buy milk')]),
      ...columns,
    ])
    await userEvent.click(await screen.findByRole('button', { name: 'Board' }))
    expect(router.state.location.search).toBe('?view=board')
  })

  it('has a column per status in order, with done columns collapsed', async () => {
    renderApp('/tasks?view=board', [signedIn, counts, ...columns])

    await waitFor(() =>
      expect(
        board()
          .getAllByRole('region')
          .map((r) => r.getAttribute('aria-label')),
      ).toEqual(['To do', 'In progress', 'Done']),
    )
    expect(await column('To do').findByText('Buy milk')).toBeInTheDocument()
    expect(await column('In progress').findByText('Walk dog')).toBeInTheDocument()
    expect(column('Done').queryByText('Pay rent')).not.toBeInTheDocument()

    await userEvent.click(column('Done').getByRole('button', { name: 'Expand Done' }))
    expect(await column('Done').findByText('Pay rent')).toBeInTheDocument()
    expect(localStorage.getItem('board-collapsed')).toBe(JSON.stringify({ [DONE]: false }))

    await userEvent.click(
      column('In progress').getByRole('button', { name: 'Collapse In progress' }),
    )
    expect(column('In progress').queryByText('Walk dog')).not.toBeInTheDocument()
  })

  it('moves a card to another column with its status menu', async () => {
    const doing = [task('2', 'Walk dog', DOING)]
    renderApp('/tasks?view=board', [
      signedIn,
      counts,
      columns[0],
      columns[2],
      // The target column refetches: only the server knows where it lands.
      {
        ...listMock(DOING, []),
        result: vi
          .fn()
          .mockReturnValueOnce(listMock(DOING, doing).result)
          .mockReturnValue(listMock(DOING, [task('1', 'Buy milk', DOING), ...doing]).result),
      },
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DOING } },
        result: {
          data: {
            changeTaskStatus: {
              __typename: 'ChangeTaskStatusPayload',
              task: task('1', 'Buy milk', DOING),
              errors: [],
            },
          },
        },
      },
    ])

    await userEvent.click(
      await (
        await columnLoaded('To do')
      ).findByRole('button', {
        name: 'Status of "Buy milk": To do. Change status',
      }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'In progress' }))

    await waitFor(() => expect(column('To do').queryByText('Buy milk')).not.toBeInTheDocument())
    expect(await column('In progress').findByText('Buy milk')).toBeInTheDocument()
  })

  it('gives every card a drag handle with instructions', async () => {
    renderApp('/tasks?view=board', [signedIn, counts, ...columns])
    const handle = await (
      await columnLoaded('To do')
    ).findByRole('button', {
      name: 'Move "Buy milk" to another column',
    })
    const described = document.getElementById(handle.getAttribute('aria-describedby') ?? '')
    expect(described).toHaveTextContent(/left and right arrow keys/)
  })
})

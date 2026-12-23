import type { MockLink } from '@apollo/client/testing'
import { MockedProvider } from '@apollo/client/testing/react'
import { act, renderHook } from '@testing-library/react'
import { toast } from 'sonner'
import { createCache } from '@/lib/apollo'
import { MoveTaskMutation, TasksQuery } from './operations'
import { useTaskActions, type Task } from './useTaskActions'

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

const task = (id: string): Task => ({
  __typename: 'Task',
  id,
  title: `Task ${id}`,
  description: null,
  priority: 'MEDIUM',
  dueOn: null,
  completed: false,
  completedAt: null,
  status: { __typename: 'Status', id: 'todo' },
  overdue: false,
  position: Number(id),
  createdAt: '2026-12-20T10:00:00Z',
})

const variables = { statusId: null, search: null, sort: 'MANUAL', first: 25 } as const

function setup(mocks: MockLink.MockedResponse[]) {
  const cache = createCache()
  cache.writeQuery({
    query: TasksQuery,
    variables,
    data: {
      tasks: {
        edges: ['1', '2', '3'].map((id) => ({
          cursor: id,
          node: task(id),
        })),
        pageInfo: { hasNextPage: false, endCursor: '3' },
      },
    },
  })
  const { result } = renderHook(() => useTaskActions(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <MockedProvider mocks={mocks} cache={cache}>
        {children}
      </MockedProvider>
    ),
  })
  const order = () =>
    cache.readQuery({ query: TasksQuery, variables })!.tasks!.edges!.map((e) => e!.node!.id)
  return { result, order }
}

const moveMock = (result: MockLink.MockedResponse['result'] | Error): MockLink.MockedResponse => ({
  request: { query: MoveTaskMutation, variables: { id: '3', afterId: null } },
  ...(result instanceof Error ? { error: result } : { result }),
})

describe('moveTask', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps the new order when the server agrees', async () => {
    const { result, order } = setup([
      moveMock({
        data: { moveTask: { __typename: 'MoveTaskPayload', movedTasks: [], errors: [] } },
      }),
    ])
    await act(() => result.current.moveTask(task('3'), null))
    expect(order()).toEqual(['3', '1', '2'])
  })

  it('restores the order and explains when the server refuses', async () => {
    const { result, order } = setup([
      moveMock({
        data: {
          moveTask: {
            __typename: 'MoveTaskPayload',
            movedTasks: [],
            errors: [
              {
                __typename: 'UserError',
                path: ['afterId'],
                message: 'Switch to manual sorting to reorder tasks',
              },
            ],
          },
        },
      }),
    ])
    await act(() => result.current.moveTask(task('3'), null))
    expect(order()).toEqual(['1', '2', '3'])
    expect(toast.error).toHaveBeenCalledWith('Switch to manual sorting to reorder tasks')
  })

  it('restores the order when the request fails', async () => {
    const { result, order } = setup([moveMock(new Error('Failed to fetch'))])
    await act(() => result.current.moveTask(task('3'), null))
    expect(order()).toEqual(['1', '2', '3'])
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Couldn't move the task"))
  })
})

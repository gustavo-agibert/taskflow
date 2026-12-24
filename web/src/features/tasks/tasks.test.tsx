import { LIST_ROW } from './listRow'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { CLIENT_ID } from '@/lib/client-id'
import { renderApp } from '@/test/render'
import { DOING, DONE, signedIn, TODO, user } from '@/test/mocks'
import {
  ChangeTaskStatusMutation,
  CreateTaskMutation,
  DeleteTaskMutation,
  RestoreTaskMutation,
  TaskCountsQuery,
  TaskEventsSubscription,
  TasksQuery,
  UpdateTaskMutation,
} from './operations'

const task = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  __typename: 'Task' as const,
  id,
  title,
  description: null,
  priority: 'MEDIUM',
  dueOn: null,
  completed: false,
  completedAt: null,
  overdue: false,
  position: 1,
  createdAt: '2026-12-20T10:00:00Z',
  status: { __typename: 'Status' as const, id: extra.completed ? DONE : TODO },
  ...extra,
})

// The old filters, as the default statuses they became.
const STATUS_IDS: Record<string, string | null> = { ALL: null, PENDING: TODO, COMPLETED: DONE }

type T = ReturnType<typeof task>

const listMock = (
  tasks: T[],
  {
    status = 'ALL',
    search = null as string | null,
    after,
    hasNextPage = false,
    endCursor = null as string | null,
  }: {
    status?: string
    search?: string | null
    after?: string
    hasNextPage?: boolean
    endCursor?: string | null
  } = {},
): MockLink.MockedResponse => ({
  request: {
    query: TasksQuery,
    variables: {
      statusId: Object.hasOwn(STATUS_IDS, status) ? STATUS_IDS[status] : status,
      search,
      sort: 'NEWEST',
      first: 25,
      ...(after ? { after } : {}),
    },
  },
  result: {
    data: {
      tasks: {
        __typename: 'TaskConnection',
        edges: tasks.map((node) => ({ __typename: 'TaskEdge', cursor: `c-${node.id}`, node })),
        pageInfo: { __typename: 'PageInfo', hasNextPage, endCursor },
      },
    },
  },
})

// pending tasks are in To do, the rest in Done.
const countsMock = (
  total: number,
  pending: number,
  search: string | null = null,
): MockLink.MockedResponse => ({
  request: { query: TaskCountsQuery, variables: { search } },
  result: {
    data: {
      statusCounts: [
        [TODO, pending],
        [DOING, 0],
        [DONE, total - pending],
      ].map(([statusId, count]) => ({ __typename: 'StatusCount', statusId, count })),
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
})

const payload = (typename: string, field: string, value: unknown) => ({
  data: { [field]: { __typename: typename, task: value, errors: [] } },
})

const rows = () => within(screen.getByRole('list', { name: 'Tasks' })).getAllByRole('listitem')

describe('task list', () => {
  it('lists tasks with priority and due date, and shows the counts', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 1),
      listMock([
        task('1', 'Buy milk', { priority: 'HIGH', dueOn: '2020-01-01', overdue: true }),
        task('2', 'Write report', { completed: true }),
      ]),
    ])

    expect(await screen.findByText('Buy milk')).toBeInTheDocument()
    expect(screen.getByText('High')).toBeInTheDocument()
    expect(screen.getByText(/^Overdue since/)).toBeInTheDocument()
    // The checkbox needs the statuses, which may land after the list.
    expect(
      await screen.findByRole('checkbox', { name: 'Move "Write report" to To do' }),
    ).toBeChecked()
    expect(await screen.findByRole('link', { name: /To do\s*1/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /All\s*2/ })).toHaveAttribute('aria-current', 'page')
  })

  it('gives every row the same height, with the full text in tooltips', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 0),
      listMock([
        task('1', 'A very long title that the row cuts', { description: 'Line one\nLine two' }),
        task('2', 'No description'),
      ]),
    ])

    const long = await screen.findByText('A very long title that the row cuts')
    expect(long).toHaveAttribute('title', 'A very long title that the row cuts')
    expect(long).toHaveClass('line-clamp-1')
    expect(screen.getByText(/Line one/)).toHaveAttribute('title', 'Line one\nLine two')
    const rows = screen.getAllByRole('listitem').filter((li) => li.dataset.test === 'task')
    expect(rows).toHaveLength(2)
    for (const row of rows) expect(row.className).toContain(LIST_ROW)
  })

  it('shows an empty state per filter', async () => {
    renderApp(`/tasks?status=${DONE}`, [
      signedIn,
      countsMock(0, 0),
      listMock([], { status: 'COMPLETED' }),
    ])
    expect(await screen.findByText('Nothing in Done')).toBeInTheDocument()
  })

  it('shows an error with a retry', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(1, 1),
      { ...listMock([]), result: undefined, error: new Error('Failed to fetch') },
      listMock([task('1', 'Buy milk')]),
    ])

    expect(await screen.findByText("Couldn't load your tasks")).toBeInTheDocument()
    expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Buy milk')).toBeInTheDocument()
  })

  it('loads the next page', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'First')], { hasNextPage: true, endCursor: 'c-1' }),
      listMock([task('2', 'Second')], { after: 'c-1' }),
    ])

    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }))

    expect(await screen.findByText('Second')).toBeInTheDocument()
    expect(rows().map((r) => r.textContent)).toEqual([
      expect.stringContaining('First'),
      expect.stringContaining('Second'),
    ])
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('keeps infinite scroll working after a list was shown stale', async () => {
    // Record what the sentinel's observer watches (jsdom has none).
    const watched: Element[] = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = (node: Element) => watched.push(node)
        disconnect = () => {}
      },
    )
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'First')], { hasNextPage: true, endCursor: 'c-1' }),
      {
        ...listMock([task('1', 'First')], {
          status: 'PENDING',
          hasNextPage: true,
          endCursor: 'c-1',
        }),
        delay: 100,
      },
    ])
    await screen.findByText('First')
    await userEvent.click(await screen.findByRole('link', { name: /To do/ }))
    await waitFor(() => expect(screen.getByText('First').closest('[aria-busy]')).toBeNull())

    // Same hasNextPage and cursor as before, but the sentinel is a new node:
    // it must be the one being watched.
    const sentinel = screen.getByRole('button', { name: 'Load more' }).parentElement!
    expect(watched.at(-1)).toBe(sentinel)
    vi.unstubAllGlobals()
  })

  it('searches after the user stops typing, via the URL', async () => {
    const { router } = renderApp('/tasks', [
      signedIn,
      countsMock(1, 1),
      countsMock(0, 0, 'zzz'),
      listMock([task('1', 'Buy milk')]),
      listMock([], { search: 'zzz' }),
    ])
    await screen.findByText('Buy milk')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'zzz')

    expect(await screen.findByText('No tasks match “zzz”')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?q=zzz')
  })
})

describe('manual order', () => {
  it('shows reorder handles only when sorting by "My order"', async () => {
    renderApp('/tasks', [
      { ...signedIn, result: { data: { me: { ...user, sortMode: 'MANUAL' } } } },
      countsMock(1, 1),
      {
        ...listMock([task('1', 'Buy milk')]),
        request: {
          ...listMock([]).request,
          variables: { statusId: null, search: null, sort: 'MANUAL', first: 25 },
        },
      },
    ])
    expect(await screen.findByRole('button', { name: 'Reorder "Buy milk"' })).toBeInTheDocument()
  })

  it('has no handles under other sorts', async () => {
    renderApp('/tasks', [signedIn, countsMock(1, 1), listMock([task('1', 'Buy milk')])])
    await screen.findByText('Buy milk')
    expect(screen.queryByRole('button', { name: /Reorder/ })).not.toBeInTheDocument()
  })
})

describe('live updates', () => {
  it('shows a task created in another tab, and refreshes the counts', async () => {
    const elsewhere = task('9', 'Added on my phone')
    renderApp(
      '/tasks',
      [
        signedIn,
        {
          request: { query: TaskCountsQuery, variables: { search: null } },
          result: vi
            .fn()
            .mockReturnValueOnce(countsMock(1, 1).result)
            .mockReturnValue(countsMock(2, 2).result),
          maxUsageCount: Number.POSITIVE_INFINITY,
        },
        listMock([task('1', 'Buy milk')]),
        {
          request: { query: TaskEventsSubscription },
          result: {
            data: {
              taskEvents: {
                __typename: 'TaskEvent',
                kind: 'CREATED',
                afterId: null,
                origin: null,
                task: elsewhere,
              },
            },
          },
          delay: 50,
        },
      ],
      { live: true },
    )

    await waitFor(() => expect(rows()[0]).toHaveTextContent('Added on my phone'))
    expect(await screen.findByRole('link', { name: /All\s*2/ })).toBeInTheDocument()
  })

  it('removes a task deleted in another tab', async () => {
    renderApp(
      '/tasks',
      [
        signedIn,
        countsMock(2, 2),
        listMock([task('1', 'Buy milk'), task('2', 'Walk dog')]),
        {
          request: { query: TaskEventsSubscription },
          result: {
            data: {
              taskEvents: {
                __typename: 'TaskEvent',
                kind: 'DELETED',
                afterId: null,
                origin: null,
                task: task('1', 'Buy milk'),
              },
            },
          },
          delay: 50,
        },
      ],
      { live: true },
    )

    await screen.findByText('Walk dog')
    await waitFor(() => expect(screen.queryByText('Buy milk')).not.toBeInTheDocument())
  })

  it("skips this tab's own echoes, which it applied already", async () => {
    // A DELETED event from elsewhere removes the row (see above); the same
    // event caused by this tab must change nothing.
    renderApp(
      '/tasks',
      [
        signedIn,
        countsMock(1, 1),
        listMock([task('1', 'Buy milk')]),
        {
          request: { query: TaskEventsSubscription },
          result: {
            data: {
              taskEvents: {
                __typename: 'TaskEvent',
                kind: 'DELETED',
                afterId: null,
                origin: CLIENT_ID,
                task: task('1', 'Buy milk'),
              },
            },
          },
          delay: 50,
        },
      ],
      { live: true },
    )

    await screen.findByText('Buy milk')
    await new Promise((r) => setTimeout(r, 200))
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
  })
})

describe('list URL state', () => {
  it('ignores unknown status values', async () => {
    renderApp('/tasks?status=toString', [
      signedIn,
      countsMock(1, 1),
      listMock([task('1', 'Buy milk')]),
    ])
    expect(await screen.findByText('Buy milk')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /All/ })).toHaveAttribute('aria-current', 'page')
  })

  it('keeps a trailing space while typing a multi-word search', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(1, 1),
      countsMock(0, 0, 'buy'),
      countsMock(0, 0, 'buy milk'),
      listMock([task('1', 'Buy milk')]),
      listMock([], { search: 'buy' }),
      listMock([], { search: 'buy milk' }),
    ])
    await screen.findByText('Buy milk')
    const box = screen.getByRole('searchbox', { name: 'Search tasks' })

    await userEvent.type(box, 'buy ')
    await new Promise((r) => setTimeout(r, 400)) // let the debounce fire
    await userEvent.type(box, 'milk')

    expect(box).toHaveValue('buy milk')
  })
})

describe('task actions', () => {
  it('rolls back an optimistic change that fails', async () => {
    renderApp(`/tasks?status=${TODO}`, [
      signedIn,
      countsMock(1, 1),
      listMock([task('1', 'Buy milk')], { status: 'PENDING' }),
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DONE } },
        error: new Error('Failed to fetch'),
      },
    ])

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }))

    expect(await screen.findByText(/Couldn't move the task/)).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Move "Buy milk" to Done' })).not.toBeChecked()
  })

  it('says where moves are set when the server refuses one', async () => {
    renderApp(`/tasks?status=${TODO}`, [
      signedIn,
      countsMock(1, 1),
      listMock([task('1', 'Buy milk')], { status: 'PENDING' }),
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DONE } },
        result: {
          data: {
            changeTaskStatus: {
              __typename: 'ChangeTaskStatusPayload',
              task: null,
              errors: [
                {
                  __typename: 'UserError',
                  path: ['statusId'],
                  message: "Can't move from To do to Done.",
                },
              ],
            },
          },
        },
      },
    ])

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }))

    // One full stop, not two, when the message has its own.
    expect(
      await screen.findByText("Couldn't move the task. Can't move from To do to Done."),
    ).toBeInTheDocument()
    expect(screen.getByText('Allowed moves are set in Manage statuses.')).toBeInTheDocument()
  })

  it('says so when the next page fails to load', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'First')], { hasNextPage: true, endCursor: 'c-1' }),
      { ...listMock([], { after: 'c-1' }), result: undefined, error: new Error('Failed to fetch') },
    ])

    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }))

    expect(await screen.findByText(/Couldn't load more tasks/)).toBeInTheDocument()
    expect(screen.getByText('First')).toBeInTheDocument()
  })

  it('adds a task to the top of the list', async () => {
    const created = task('3', 'New one', { priority: 'HIGH' })
    renderApp('/tasks', [
      signedIn,
      {
        // 1 task at first; the refetch after the create sees 2.
        request: { query: TaskCountsQuery, variables: { search: null } },
        result: vi
          .fn()
          .mockReturnValueOnce(countsMock(1, 1).result)
          .mockReturnValue(countsMock(2, 2).result),
        maxUsageCount: Number.POSITIVE_INFINITY,
      },
      listMock([task('1', 'Buy milk')]),
      {
        request: {
          query: CreateTaskMutation,
          variables: { title: 'New one', description: null, priority: 'HIGH', dueOn: null },
        },
        result: payload('CreateTaskPayload', 'createTask', created),
      },
    ])
    await screen.findByText('Buy milk')

    await userEvent.type(screen.getByRole('textbox', { name: 'New task title' }), 'New one')
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Priority' }), 'HIGH')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => expect(rows()[0]).toHaveTextContent('New one'))
    await waitFor(() => expect(rows()[0]).not.toHaveAttribute('aria-busy')) // saved, not optimistic
    expect(await screen.findByRole('link', { name: /All\s*2/ })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'New task title' })).toHaveValue('')
    // The form starts over, priority included, like the due date.
    expect(screen.getByRole('combobox', { name: 'Priority' })).toHaveValue('MEDIUM')
  })

  it('adds a task with a description, submitted with Ctrl+Enter', async () => {
    const created = task('3', 'New one', { description: 'Two lines\nof detail' })
    renderApp('/tasks', [
      signedIn,
      { ...countsMock(1, 1), maxUsageCount: Number.POSITIVE_INFINITY },
      listMock([task('1', 'Buy milk')]),
      {
        request: {
          query: CreateTaskMutation,
          variables: {
            title: 'New one',
            description: 'Two lines\nof detail',
            priority: 'MEDIUM',
            dueOn: null,
          },
        },
        result: payload('CreateTaskPayload', 'createTask', created),
      },
    ])
    await screen.findByText('Buy milk')
    const form = screen.getByRole('form', { name: 'New task' })
    expect(within(form).queryByRole('textbox', { name: 'New task description' })).toBeNull()

    await userEvent.type(within(form).getByRole('textbox', { name: 'New task title' }), 'New one')
    const toggle = within(form).getByRole('button', { name: 'Details' })
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const details = within(form).getByRole('textbox', { name: 'New task description' })
    await waitFor(() => expect(details).toHaveFocus())
    // Plain Enter is a new line, not a submit.
    await userEvent.type(details, 'Two lines{enter}of detail')
    expect(details).toHaveValue('Two lines\nof detail')
    await userEvent.keyboard('{Control>}{Enter}{/Control}')

    await waitFor(() => expect(rows()[0]).toHaveTextContent('New one'))
    await waitFor(() => expect(rows()[0]).not.toHaveAttribute('aria-busy'))
    // The form starts over, details closed.
    expect(within(form).queryByRole('textbox', { name: 'New task description' })).toBeNull()
    expect(within(form).getByRole('button', { name: 'Details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })

  it('clears a validation message once focus leaves the form, not while it stays', async () => {
    renderApp('/tasks', [signedIn, countsMock(0, 0), listMock([])])
    await screen.findByText('No tasks yet')
    const form = screen.getByRole('form', { name: 'New task' })
    const title = within(form).getByRole('textbox', { name: 'New task title' })

    await userEvent.type(title, '{enter}')
    expect(await within(form).findByText('Give the task a title')).toBeInTheDocument()
    // Inside the form (Details, the fields): the message stays.
    await userEvent.click(within(form).getByRole('button', { name: 'Details' }))
    await userEvent.click(within(form).getByRole('combobox', { name: 'Priority' }))
    expect(within(form).getByText('Give the task a title')).toBeInTheDocument()

    // Focus elsewhere on the page: it goes.
    await userEvent.click(screen.getByRole('button', { name: 'Board' }))
    await waitFor(() => expect(within(form).queryByText('Give the task a title')).toBeNull())
  })

  it('clears a validation message on Escape in the title', async () => {
    renderApp('/tasks', [signedIn, countsMock(0, 0), listMock([])])
    await screen.findByText('No tasks yet')
    const form = screen.getByRole('form', { name: 'New task' })

    await userEvent.type(within(form).getByRole('textbox', { name: 'New task title' }), '{enter}')
    expect(await within(form).findByText('Give the task a title')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')

    expect(within(form).queryByText('Give the task a title')).toBeNull()
  })

  describe('on a phone', () => {
    beforeEach(() => {
      // A narrow screen: width queries don't match.
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) =>
          ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
          }) as MediaQueryList,
      )
    })
    afterEach(() => vi.restoreAllMocks())

    it('tabs in the order shown: title, Add, Details, then the fields', async () => {
      renderApp('/tasks', [signedIn, countsMock(0, 0), listMock([])])
      await screen.findByText('No tasks yet')
      const form = screen.getByRole('form', { name: 'New task' })
      const tabbable = () =>
        [...form.querySelectorAll<HTMLElement>('input, select, textarea, button')].map(
          (el) => el.getAttribute('aria-label') ?? el.textContent?.trim(),
        )

      // The fields wait under Details; Add keeps its name with only an icon.
      expect(tabbable()).toEqual(['New task title', 'Add', 'Details'])
      await userEvent.click(within(form).getByRole('button', { name: 'Details' }))
      expect(tabbable()).toEqual([
        'New task title',
        'Add',
        'Details',
        'Priority',
        'Due date',
        'New task description',
      ])
      expect(within(form).getByRole('button', { name: 'Details' })).toHaveAttribute(
        'aria-controls',
        'new-task-details',
      )
    })

    it('shows what is set under Details while they are closed', async () => {
      renderApp('/tasks', [signedIn, countsMock(0, 0), listMock([])])
      await screen.findByText('No tasks yet')
      const form = screen.getByRole('form', { name: 'New task' })
      const details = within(form).getByRole('button', { name: 'Details' })

      await userEvent.click(details)
      await userEvent.selectOptions(
        within(form).getByRole('combobox', { name: 'Priority' }),
        'HIGH',
      )
      await userEvent.click(details)

      expect(within(form).getByText('High priority')).toBeInTheDocument()
    })
  })

  it("keeps the text and shows the API's validation error", async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(0, 0),
      listMock([]),
      {
        request: {
          query: CreateTaskMutation,
          variables: { title: 'x', description: null, priority: 'MEDIUM', dueOn: null },
        },
        result: {
          data: {
            createTask: {
              __typename: 'CreateTaskPayload',
              task: null,
              errors: [
                { __typename: 'UserError', path: ['title'], message: 'Title is not allowed' },
              ],
            },
          },
        },
      },
    ])
    await screen.findByText('No tasks yet')

    await userEvent.type(screen.getByRole('textbox', { name: 'New task title' }), 'x{enter}')

    expect(await screen.findByText('Title is not allowed')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'New task title' })).toHaveValue('x')
  })

  it('completes a task, which leaves the pending list', async () => {
    renderApp(`/tasks?status=${TODO}`, [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog')], { status: 'PENDING' }),
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DONE } },
        result: payload(
          'ChangeTaskStatusPayload',
          'changeTaskStatus',
          task('1', 'Buy milk', { completed: true }),
        ),
      },
    ])

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }))

    await waitFor(() => expect(screen.queryByText('Buy milk')).not.toBeInTheDocument())
    expect(within(screen.getByRole('main')).getByText('Walk dog')).toBeInTheDocument()
  })

  it('deletes a task and can undo it', async () => {
    const milk = task('1', 'Buy milk')
    renderApp('/tasks', [
      signedIn,
      countsMock(1, 1),
      listMock([milk]),
      {
        request: { query: DeleteTaskMutation, variables: { id: '1' } },
        result: payload('DeleteTaskPayload', 'deleteTask', { __typename: 'Task', id: '1' }),
      },
      {
        request: { query: RestoreTaskMutation, variables: { id: '1' } },
        result: payload('RestoreTaskPayload', 'restoreTask', milk),
      },
      // A restored task keeps its creation date, so under "Newest first"
      // only the server knows where it goes: the list is refetched.
      listMock([milk]),
    ])

    await userEvent.click(await screen.findByRole('button', { name: 'Delete "Buy milk"' }))
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument()

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(
      await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }),
    ).toBeInTheDocument()
  })

  it('ignores a second click that lands on the row which slid into place', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog')]),
      {
        request: { query: DeleteTaskMutation, variables: { id: '1' } },
        result: payload('DeleteTaskPayload', 'deleteTask', { __typename: 'Task', id: '1' }),
      },
      // Mocked so that, were the stray click to act, it would visibly succeed.
      {
        request: { query: DeleteTaskMutation, variables: { id: '2' } },
        result: payload('DeleteTaskPayload', 'deleteTask', { __typename: 'Task', id: '2' }),
      },
    ])
    const spot = { clientX: 300, clientY: 40, detail: 1 }

    // A double-click: the first click deletes "Buy milk", "Walk dog" moves up,
    // and the second click lands on its Delete button at the same spot.
    fireEvent.click(await screen.findByRole('button', { name: 'Delete "Buy milk"' }), spot)
    await waitFor(() => expect(rows()).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: 'Delete "Walk dog"' }), {
      ...spot,
      detail: 2,
    })

    // Give a stray (optimistic) delete time to show before checking.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.getByRole('button', { name: 'Delete "Walk dog"' })).toBeInTheDocument()
  })

  it('still takes a quick second click on the same task, or one aimed elsewhere', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog')]),
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DONE } },
        result: payload(
          'ChangeTaskStatusPayload',
          'changeTaskStatus',
          task('1', 'Buy milk', { completed: true }),
        ),
      },
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: TODO } },
        result: payload('ChangeTaskStatusPayload', 'changeTaskStatus', task('1', 'Buy milk')),
      },
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '2', statusId: DONE } },
        result: payload(
          'ChangeTaskStatusPayload',
          'changeTaskStatus',
          task('2', 'Walk dog', { completed: true }),
        ),
      },
    ])
    const at = (clientY: number, detail = 1) => ({ clientX: 20, clientY, detail })

    // A mistaken tick, undone at once, as a double-click on the same box.
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }),
      at(40),
    )
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Move "Buy milk" to To do' }),
      at(40, 2),
    )
    expect(
      await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }),
    ).toBeInTheDocument()

    // Straight on to the next task, somewhere else on screen.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Move "Walk dog" to Done' }), at(110))
    expect(
      await screen.findByRole('checkbox', { name: 'Move "Walk dog" to To do' }),
    ).toBeInTheDocument()
  })

  it('deletes once however many clicks land before the row goes', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog')]),
      {
        request: { query: DeleteTaskMutation, variables: { id: '1' } },
        result: payload('DeleteTaskPayload', 'deleteTask', { __typename: 'Task', id: '1' }),
      },
    ])

    const del = await screen.findByRole('button', { name: 'Delete "Buy milk"' })
    // Toasts from earlier tests can linger: count only the new ones.
    const failures = () => screen.queryAllByText(/Couldn't delete/).length
    const failuresBefore = failures()
    for (let i = 0; i < 3; i++) fireEvent.click(del, { detail: 1 })

    await waitFor(() =>
      expect(within(screen.getByRole('main')).queryByText('Buy milk')).not.toBeInTheDocument(),
    )
    // Only one delete is mocked: a second request would fail and say so.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(failures()).toBe(failuresBefore)
    expect(within(screen.getByRole('main')).getByText('Walk dog')).toBeInTheDocument()
  })

  it('keeps one editor open at a time', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(2, 2),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog')]),
    ])

    // Real clicks on two rows land at different heights (see shiftedClick.ts).
    fireEvent.click(await screen.findByRole('button', { name: 'Edit "Buy milk"' }), {
      detail: 1,
      clientY: 40,
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Edit "Walk dog"' }), {
      detail: 1,
      clientY: 110,
    })

    expect(await screen.findAllByRole('form', { name: /^Edit/ })).toHaveLength(1)
    expect(screen.getByRole('form', { name: 'Edit "Walk dog"' })).toBeInTheDocument()
    expect(
      await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' }),
    ).toBeInTheDocument()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('form', { name: /^Edit/ })).not.toBeInTheDocument()
  })

  it('edits a task inline and cancels with Escape', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(1, 1),
      listMock([task('1', 'Buy milk')]),
      {
        request: {
          query: UpdateTaskMutation,
          variables: {
            id: '1',
            title: 'Buy oat milk',
            description: 'The barista one',
            priority: 'MEDIUM',
            dueOn: null,
          },
        },
        result: payload(
          'UpdateTaskPayload',
          'updateTask',
          task('1', 'Buy oat milk', { description: 'The barista one' }),
        ),
      },
    ])

    await userEvent.click(await screen.findByRole('button', { name: 'Edit "Buy milk"' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('form', { name: 'Edit "Buy milk"' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Edit "Buy milk"' }))
    const title = screen.getByLabelText('Title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Buy oat milk')
    await userEvent.type(screen.getByLabelText('Description'), 'The barista one')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Buy oat milk')).toBeInTheDocument()
    expect(screen.getByText('The barista one')).toBeInTheDocument()
  })
})

describe('keyboard shortcuts', () => {
  const page = () => [signedIn, countsMock(1, 1), listMock([task('1', 'Buy milk')])]
  // In <main>: toasts left by earlier tests may mention the same title.
  // The list, and the status tabs that the number keys switch between.
  const loaded = async () => {
    await within(await screen.findByRole('main')).findByText('Buy milk')
    await screen.findByRole('link', { name: /Done/ })
  }

  it('focuses the new-task field with n and the search with /', async () => {
    renderApp('/tasks', page())
    await loaded()

    await userEvent.keyboard('n')
    expect(screen.getByRole('textbox', { name: 'New task title' })).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'New task title' })).toHaveValue('')

    await userEvent.click(document.body)
    await userEvent.keyboard('/')
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toHaveFocus()
  })

  it('switches to All with 1 and to each status, in order, with 2 to 9', async () => {
    const { router } = renderApp('/tasks', [
      ...page(),
      listMock([], { status: TODO }),
      listMock([], { status: DOING }),
      listMock([], { status: DONE }),
    ])
    await loaded()

    await userEvent.keyboard('2')
    expect(router.state.location.search).toBe(`?status=${TODO}`)
    await userEvent.keyboard('3')
    expect(router.state.location.search).toBe(`?status=${DOING}`)
    await userEvent.keyboard('4')
    expect(router.state.location.search).toBe(`?status=${DONE}`)
    await userEvent.keyboard('5') // only three statuses: nothing
    expect(router.state.location.search).toBe(`?status=${DONE}`)
    await userEvent.keyboard('1')
    expect(router.state.location.search).toBe('')
  })

  it('shows the list of shortcuts with ?', async () => {
    renderApp('/tasks', page())
    await loaded()

    await userEvent.keyboard('?')
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(within(dialog).getByText('New task')).toBeInTheDocument()
    // Focus starts on the heading: a Space now must not turn shortcuts off.
    await waitFor(() =>
      expect(within(dialog).getByRole('heading', { name: 'Keyboard shortcuts' })).toHaveFocus(),
    )
    await userEvent.keyboard(' ')
    expect(within(dialog).getByRole('checkbox', { name: 'Single-key shortcuts' })).toBeChecked()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveFocus()
  })

  it('stays out of the way while typing', async () => {
    const { router } = renderApp('/tasks', page())
    await loaded()
    const field = screen.getByRole('textbox', { name: 'New task title' })

    await userEvent.type(field, 'n/2?')
    expect(field).toHaveValue('n/2?')
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('ignores keys held with a modifier, and takes N with Caps Lock', async () => {
    const { router } = renderApp('/tasks', page())
    await loaded()

    await userEvent.keyboard('{Control>}2{/Control}{Meta>}n{/Meta}')
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('textbox', { name: 'New task title' })).not.toHaveFocus()

    await userEvent.keyboard('N')
    expect(screen.getByRole('textbox', { name: 'New task title' })).toHaveFocus()
  })

  it('still works with a task checkbox focused', async () => {
    const { router } = renderApp('/tasks', [...page(), listMock([], { status: 'PENDING' })])
    await loaded()
    screen.getByRole('checkbox', { name: 'Move "Buy milk" to Done' }).focus()

    await userEvent.keyboard('2')
    expect(router.state.location.search).toBe(`?status=${TODO}`)
  })

  it('can be turned off from the shortcuts dialog, and stays off', async () => {
    const { router } = renderApp('/tasks', page())
    await loaded()

    await userEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Single-key shortcuts' }))
    expect(localStorage.getItem('shortcuts')).toBe('off')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.keyboard('2?')
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    localStorage.clear()
  })
})

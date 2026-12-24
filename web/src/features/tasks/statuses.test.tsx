import { act, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import userEvent from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { renderApp } from '@/test/render'
import { defaultStatuses, DOING, DONE, signedIn, statusesMock, TODO } from '@/test/mocks'
import {
  ChangeTaskStatusMutation,
  CreateStatusMutation,
  DeleteStatusMutation,
  ReorderStatusesMutation,
  SetStatusTransitionsMutation,
  StatusEventsSubscription,
  StatusesQuery,
  UpdateStatusMutation,
  TaskCountsQuery,
  TaskEventsSubscription,
  TasksQuery,
} from './operations'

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

const listMock = (tasks: ReturnType<typeof task>[], statusId: string | null = null) => ({
  request: {
    query: TasksQuery,
    variables: { statusId, search: null, sort: 'NEWEST', first: 25 },
  },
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

const countsMock = (todo: number, doing = 0, done = 0): MockLink.MockedResponse => ({
  request: { query: TaskCountsQuery, variables: { search: null } },
  result: {
    data: {
      statusCounts: [
        [TODO, todo],
        [DOING, doing],
        [DONE, done],
      ].map(([statusId, count]) => ({ __typename: 'StatusCount', statusId, count })),
    },
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
})

const statusPayload = (field: string, statuses: unknown, extra = {}) => ({
  data: {
    [field]: { __typename: 'Payload', statuses, errors: [], ...extra },
  },
})

const main = () => within(screen.getByRole('main'))
const loadedMain = async () => within(await screen.findByRole('main'))

describe('statuses in the list', () => {
  it('has a tab per status, in order, with counts, and filters by status', async () => {
    const { router } = renderApp('/tasks', [
      signedIn,
      countsMock(2, 1, 0),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog', DOING)]),
      listMock([task('2', 'Walk dog', DOING)], DOING),
    ])
    const nav = within(await screen.findByRole('navigation', { name: 'Filter tasks' }))
    await waitFor(() =>
      expect(nav.getAllByRole('link').map((l) => l.textContent)).toEqual([
        'All3',
        'To do2',
        'In progress1',
        'Done0',
      ]),
    )

    await userEvent.click(nav.getByRole('link', { name: /In progress/ }))
    expect(router.state.location.search).toBe(`?status=${DOING}`)
    await waitFor(() => expect(main().queryByText('Buy milk')).not.toBeInTheDocument())
    expect(await main().findByText('Walk dog')).toBeInTheDocument()
  })

  it('keeps the list on screen, inactive, while another filter loads (no jump)', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(1, 1, 0),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog', DOING)]),
      { ...listMock([task('2', 'Walk dog', DOING)], DOING), delay: 300 },
    ])
    const nav = within(await screen.findByRole('navigation', { name: 'Filter tasks' }))
    expect(await main().findByText('Buy milk')).toBeInTheDocument()

    await userEvent.click(await nav.findByRole('link', { name: /In progress/ }))
    // The old list stays (no skeleton), marked busy and inert, and says so.
    const old = main().getByText('Buy milk').closest('[aria-busy]')
    expect(old).not.toBeNull()
    expect(old).toHaveAttribute('inert')
    expect(main().getByRole('status')).toHaveTextContent('Loading tasks…')
    expect(main().queryByRole('status', { name: 'Loading tasks' })).not.toBeInTheDocument()

    await waitFor(() => expect(main().queryByText('Buy milk')).not.toBeInTheDocument())
    expect(main().getByText('Walk dog').closest('[aria-busy]')).toBeNull()
  })

  it("shows everything for a status that isn't the user's (an old link)", async () => {
    renderApp('/tasks?status=pending', [signedIn, countsMock(1), listMock([task('1', 'Buy milk')])])
    expect(await (await loadedMain()).findByText('Buy milk')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /All/ })).toHaveAttribute('aria-current', 'page')
  })

  it('moves a task with its status menu, which offers only allowed moves', async () => {
    renderApp(`/tasks?status=${TODO}`, [
      signedIn,
      countsMock(1),
      listMock([task('1', 'Buy milk')], TODO),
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
      await screen.findByRole('button', { name: 'Status of "Buy milk": To do. Change status' }),
    )
    const menu = await screen.findByRole('menu')
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((i) => i.textContent),
    ).toEqual(['In progress', 'Done'])
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'In progress' }))

    // Left To do's list, right away.
    await waitFor(() => expect(main().queryByText('Buy milk')).not.toBeInTheDocument())
  })

  it('puts a refused move back and says why', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(1),
      listMock([task('1', 'Buy milk')]),
      {
        request: { query: ChangeTaskStatusMutation, variables: { id: '1', statusId: DONE } },
        result: {
          data: {
            changeTaskStatus: {
              __typename: 'ChangeTaskStatusPayload',
              task: null,
              errors: [
                { __typename: 'UserError', path: ['statusId'], message: "Status can't change" },
              ],
            },
          },
        },
      },
    ])

    await userEvent.click(
      await screen.findByRole('button', { name: 'Status of "Buy milk": To do. Change status' }),
    )
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Done' }))
    expect(await screen.findByText(/Couldn't move the task. Status can't change/)).toBeVisible()
    expect(
      await screen.findByRole('button', { name: 'Status of "Buy milk": To do. Change status' }),
    ).toBeInTheDocument()
  })

  it("follows another tab's status changes", async () => {
    const renamed = defaultStatuses.map((s) => (s.id === DOING ? { ...s, name: 'Doing' } : s))
    renderApp(
      '/tasks',
      [
        signedIn,
        countsMock(1),
        listMock([task('1', 'Buy milk')]),
        { request: { query: TaskEventsSubscription }, delay: Infinity },
        {
          request: { query: StatusEventsSubscription },
          delay: 300,
          result: {
            data: {
              statusEvents: { __typename: 'StatusEvent', origin: 'another-tab', statuses: renamed },
            },
          },
        },
      ],
      { live: true },
    )

    expect(await screen.findByRole('link', { name: /Doing/ })).toBeInTheDocument()
  })
})

describe('managing statuses', () => {
  const open = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Manage statuses' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Statuses' }))
    await dialog.findByRole('textbox', { name: 'Name of To do' }) // statuses loaded
    return dialog
  }

  it('picks where new tasks start among the open statuses only', async () => {
    const moved = defaultStatuses.map((s) => ({ ...s, isDefault: s.id === DOING }))
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: { query: UpdateStatusMutation, variables: { id: DOING, isDefault: true } },
        result: statusPayload('updateStatus', moved),
      },
    ])
    const dialog = await open()

    const select = dialog.getByRole('combobox', { name: 'New tasks start in' })
    expect(select).toHaveValue(TODO)
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['To do', 'In progress'])
    expect(dialog.queryByRole('button', { name: /default/ })).not.toBeInTheDocument()

    await userEvent.selectOptions(select, DOING)
    await waitFor(() => expect(select).toHaveValue(DOING))
  })

  it('goes back to the saved starting status when the server refuses the change', async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: { query: UpdateStatusMutation, variables: { id: DOING, isDefault: true } },
        error: new Error('Failed to fetch'),
      },
    ])
    const dialog = await open()
    const select = dialog.getByRole('combobox', { name: 'New tasks start in' })

    await userEvent.selectOptions(select, DOING)
    expect(await screen.findByText(/Failed to fetch|Couldn't|connection/i)).toBeInTheDocument()
    await waitFor(() => expect(select).toHaveValue(TODO))
    expect(select).toBeEnabled() // Don't leave the toast for later tests, which check for none.
    act(() => void toast.dismiss())
    await waitFor(() => expect(screen.queryByText(/Couldn't save/)).toBeNull())
  })

  it('keeps the starting status and the only done status', async () => {
    renderApp('/tasks', [signedIn, countsMock(0), listMock([])])
    const dialog = await open()

    expect(dialog.getByRole('combobox', { name: 'Kind of Done' })).toBeDisabled()
    expect(dialog.getByRole('combobox', { name: 'Kind of Done' })).toHaveAttribute(
      'title',
      'Keep at least one done status, so tasks can be finished',
    )
    expect(
      dialog.getByRole('button', { name: "Done is your only done status and can't be deleted" }),
    ).toBeDisabled()
    expect(dialog.getByRole('combobox', { name: 'Kind of To do' })).toBeDisabled()
    expect(dialog.getByRole('combobox', { name: 'Kind of In progress' })).toBeEnabled()
  })

  it('adds a status', async () => {
    const review = {
      ...defaultStatuses[1],
      id: 'S-review',
      name: 'Review',
      color: 'VIOLET',
      position: 3,
      isDefault: false,
      nextStatuses: [],
    }
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: {
          query: CreateStatusMutation,
          variables: { name: 'Review', kind: 'OPEN', color: 'VIOLET' },
        },
        result: statusPayload('createStatus', [...defaultStatuses, review]),
      },
    ])
    const dialog = await open()

    await userEvent.type(dialog.getByRole('textbox', { name: 'New status name' }), 'Review')
    await userEvent.selectOptions(
      dialog.getByRole('combobox', { name: 'New status color' }),
      'VIOLET',
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Add status' }))

    expect(await dialog.findByRole('textbox', { name: 'Name of Review' })).toBeInTheDocument()
    expect(dialog.getByRole('textbox', { name: 'New status name' })).toHaveValue('')
    await userEvent.keyboard('{Escape}') // the dialog hides the page behind it
    expect(await screen.findByRole('link', { name: /Review/ })).toBeInTheDocument()
  })

  it('stops offering Add status at the limit', async () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      i < 3
        ? defaultStatuses[i]
        : {
            ...defaultStatuses[1],
            id: `S-${i}`,
            name: `Extra ${i}`,
            position: i,
            isDefault: false,
          },
    )
    renderApp('/tasks', [signedIn, countsMock(0), listMock([]), statusesMock(many)])
    const dialog = await open()

    await userEvent.type(dialog.getByRole('textbox', { name: 'New status name' }), 'One more')
    expect(dialog.getByRole('button', { name: 'Add status' })).toBeDisabled()
    expect(dialog.getByText(/the most statuses allowed \(20\)/)).toBeInTheDocument()
  })

  it("can't delete a default status, and asks where an emptied status's tasks go", async () => {
    renderApp('/tasks', [
      signedIn,
      countsMock(0, 2),
      listMock([]),
      {
        request: { query: DeleteStatusMutation, variables: { id: DOING, moveTasksTo: DONE } },
        result: statusPayload(
          'deleteStatus',
          defaultStatuses.filter((s) => s.id !== DOING),
          { movedTaskCount: 2 },
        ),
      },
    ])
    const dialog = await open()

    expect(
      dialog.getByRole('button', { name: "To do is where new tasks start and can't be deleted" }),
    ).toBeDisabled()
    await userEvent.click(dialog.getByRole('button', { name: 'Delete In progress' }))
    const ask = within(dialog.getByRole('group', { name: 'Delete In progress' }))
    expect(ask.getByText('Move its 2 tasks to')).toBeInTheDocument()
    await userEvent.selectOptions(
      ask.getByRole('combobox', { name: 'Move tasks from In progress to' }),
      DONE,
    )
    await userEvent.click(ask.getByRole('button', { name: 'Delete In progress' }))

    await waitFor(() =>
      expect(
        dialog.queryByRole('textbox', { name: 'Name of In progress' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('allows and forbids moves from the grid', async () => {
    const withBack = defaultStatuses.map((s) =>
      s.id === DONE
        ? { ...s, nextStatuses: [TODO, DOING].map((id) => ({ __typename: 'Status' as const, id })) }
        : s,
    )
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: {
          query: SetStatusTransitionsMutation,
          variables: { id: DONE, toStatusIds: [TODO, DOING] },
        },
        result: statusPayload('setStatusTransitions', withBack),
      },
    ])
    const dialog = await open()

    const box = dialog.getByRole('checkbox', { name: 'Allow moving from Done to In progress' })
    expect(box).not.toBeChecked()
    expect(dialog.getByRole('checkbox', { name: 'Allow moving from Done to To do' })).toBeChecked()
    await userEvent.click(box)
    await waitFor(() =>
      expect(
        dialog.getByRole('checkbox', { name: 'Allow moving from Done to In progress' }),
      ).toBeChecked(),
    )
  })

  it('builds quick successive grid clicks on each other', async () => {
    const next = (ids: string[]) => ids.map((id) => ({ __typename: 'Status' as const, id }))
    const withDone = (ids: string[]) =>
      defaultStatuses.map((s) => (s.id === DONE ? { ...s, nextStatuses: next(ids) } : s))
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: {
          query: SetStatusTransitionsMutation,
          variables: { id: DONE, toStatusIds: [TODO, DOING] },
        },
        delay: 50,
        result: statusPayload('setStatusTransitions', withDone([TODO, DOING])),
      },
      {
        // Built on the first click, still in flight: To do goes, In progress stays.
        request: {
          query: SetStatusTransitionsMutation,
          variables: { id: DONE, toStatusIds: [DOING] },
        },
        delay: 50,
        result: statusPayload('setStatusTransitions', withDone([DOING])),
      },
    ])
    const dialog = await open()

    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'Allow moving from Done to In progress' }),
    )
    await userEvent.click(dialog.getByRole('checkbox', { name: 'Allow moving from Done to To do' }))

    await waitFor(() =>
      expect(
        dialog.getByRole('checkbox', { name: 'Allow moving from Done to To do' }),
      ).not.toBeChecked(),
    )
    expect(
      dialog.getByRole('checkbox', { name: 'Allow moving from Done to In progress' }),
    ).toBeChecked()
    await new Promise((resolve) => setTimeout(resolve, 150)) // both answered, nothing undone
    expect(
      dialog.getByRole('checkbox', { name: 'Allow moving from Done to In progress' }),
    ).toBeChecked()
    expect(screen.queryByText(/No more mocked|Couldn't save/)).toBeNull()
  })

  it('builds quick successive moves on each other', async () => {
    const order = (ids: string[]) =>
      ids.map((id, position) => ({ ...defaultStatuses.find((s) => s.id === id)!, position }))
    renderApp('/tasks', [
      signedIn,
      countsMock(0),
      listMock([]),
      {
        request: { query: ReorderStatusesMutation, variables: { ids: [TODO, DONE, DOING] } },
        delay: 50,
        result: statusPayload('reorderStatuses', order([TODO, DONE, DOING])),
      },
      {
        request: { query: ReorderStatusesMutation, variables: { ids: [DONE, TODO, DOING] } },
        delay: 50,
        result: statusPayload('reorderStatuses', order([DONE, TODO, DOING])),
      },
    ])
    const dialog = await open()

    await userEvent.click(dialog.getByRole('button', { name: 'Move Done up' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Move Done up' }))

    await waitFor(() =>
      expect(
        dialog
          .getAllByRole('textbox', { name: /^Name of/ })
          .map((i) => (i as HTMLInputElement).value),
      ).toEqual(['Done', 'To do', 'In progress']),
    )
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(dialog.getAllByRole('textbox', { name: /^Name of/ })[0]).toHaveValue('Done')
  })

  it("doesn't save an old name back after another tab renames the status", async () => {
    const renamed = defaultStatuses.map((s) => (s.id === DOING ? { ...s, name: 'WIP' } : s))
    const updates = vi.fn(() => statusPayload('updateStatus', renamed))
    renderApp(
      '/tasks',
      [
        signedIn,
        countsMock(0),
        listMock([]),
        {
          request: { query: StatusEventsSubscription },
          delay: 400,
          result: {
            data: {
              statusEvents: { __typename: 'StatusEvent', origin: 'other', statuses: renamed },
            },
          },
        },
        {
          request: { query: UpdateStatusMutation, variables: () => true },
          result: updates,
          maxUsageCount: Number.POSITIVE_INFINITY,
        },
      ],
      { live: true },
    )
    const dialog = await open()

    const field = await dialog.findByRole('textbox', { name: 'Name of WIP' })
    expect(field).toHaveValue('WIP')
    await userEvent.click(field)
    await userEvent.tab()
    expect(updates).not.toHaveBeenCalled()
  })

  it('asks before a kind change that (un)completes tasks', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const doingDone = defaultStatuses.map((s) =>
      s.id === DOING ? { ...s, kind: 'DONE' as const } : s,
    )
    const lists = vi.fn(() => listMock([]).result)
    renderApp('/tasks', [
      signedIn,
      countsMock(0, 2),
      { ...listMock([]), result: lists },
      {
        request: { query: UpdateStatusMutation, variables: { id: DOING, kind: 'DONE' } },
        result: statusPayload('updateStatus', doingDone),
      },
    ])
    // The question needs the count: wait for it before changing the kind.
    await screen.findByRole('link', { name: /In progress\s*2/ })
    const dialog = await open()
    const kind = dialog.getByRole('combobox', { name: 'Kind of In progress' })

    await userEvent.selectOptions(kind, 'DONE')
    expect(confirm).toHaveBeenLastCalledWith(
      'Make In progress a done status? Its 2 tasks will count as completed.',
    )
    expect(kind).toHaveValue('OPEN') // declined: nothing sent

    const before = lists.mock.calls.length
    await userEvent.selectOptions(kind, 'DONE')
    await waitFor(() => expect(kind).toHaveValue('DONE'))
    await waitFor(() => expect(lists.mock.calls.length).toBeGreaterThan(before)) // tasks reloaded
    confirm.mockRestore()
  })

  it('undoes a name edit with Escape and keeps the dialog open', async () => {
    renderApp('/tasks', [signedIn, countsMock(0), listMock([])])
    const dialog = await open()
    const field = dialog.getByRole('textbox', { name: 'Name of In progress' })

    await userEvent.clear(field)
    await userEvent.type(field, 'Oops{Escape}')

    expect(field).toHaveValue('In progress')
    expect(screen.getByRole('dialog', { name: 'Statuses' })).toBeInTheDocument()
  })
})

describe('when the statuses fail to load', () => {
  it('says so on a filtered page, and retries', async () => {
    renderApp(`/tasks?status=${DOING}`, [
      signedIn,
      { request: { query: StatusesQuery }, error: new Error('Failed to fetch') },
      statusesMock(),
      countsMock(0),
      listMock([task('2', 'Walk dog', DOING)], DOING),
    ])

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load your statuses")
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await (await loadedMain()).findByText('Walk dog')).toBeInTheDocument()
  })
})

describe('live status changes', () => {
  it('reloads tasks only when a status changed kind or went away', async () => {
    const recoloured = defaultStatuses.map((s) =>
      s.id === DOING ? { ...s, color: 'PINK' as const } : s,
    )
    const lists = vi.fn(() => listMock([task('1', 'Buy milk')]).result)
    renderApp(
      '/tasks',
      [
        signedIn,
        countsMock(1),
        { ...listMock([]), result: lists },
        {
          request: { query: StatusEventsSubscription },
          delay: 300,
          result: {
            data: {
              statusEvents: { __typename: 'StatusEvent', origin: 'other', statuses: recoloured },
            },
          },
        },
      ],
      { live: true },
    )
    await (await loadedMain()).findByText('Buy milk')
    const calls = lists.mock.calls.length

    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(lists.mock.calls.length).toBe(calls)
  })
})

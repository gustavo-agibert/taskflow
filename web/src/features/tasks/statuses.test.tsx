import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { renderApp } from '@/test/render'
import { defaultStatuses, DOING, DONE, signedIn, statusesMock, TODO } from '@/test/mocks'
import {
  ChangeTaskStatusMutation,
  CreateStatusMutation,
  DeleteStatusMutation,
  SetStatusTransitionsMutation,
  StatusEventsSubscription,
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

  it('hides the checkbox where the move it makes is not allowed', async () => {
    const noShortcut = defaultStatuses.map((s) =>
      s.id === DOING ? { ...s, nextStatuses: [{ __typename: 'Status' as const, id: TODO }] } : s,
    )
    renderApp('/tasks', [
      signedIn,
      statusesMock(noShortcut),
      countsMock(1, 1),
      listMock([task('1', 'Buy milk'), task('2', 'Walk dog', DOING)]),
    ])

    expect(await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' })).toBeVisible()
    await (await loadedMain()).findByText('Walk dog')
    expect(screen.queryByRole('checkbox', { name: /"Walk dog"/ })).not.toBeInTheDocument()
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

    const box = await screen.findByRole('checkbox', { name: 'Move "Buy milk" to Done' })
    await userEvent.click(box)
    expect(await screen.findByText(/Couldn't move the task. Status can't change/)).toBeVisible()
    expect(screen.getByRole('checkbox', { name: 'Move "Buy milk" to Done' })).not.toBeChecked()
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
          delay: 30,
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
      dialog.getByRole('combobox', { name: 'New status colour' }),
      'VIOLET',
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Add status' }))

    expect(await dialog.findByRole('textbox', { name: 'Name of Review' })).toBeInTheDocument()
    expect(dialog.getByRole('textbox', { name: 'New status name' })).toHaveValue('')
    await userEvent.keyboard('{Escape}') // the dialog hides the page behind it
    expect(await screen.findByRole('link', { name: /Review/ })).toBeInTheDocument()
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
      dialog.getByRole('button', { name: "To do is a default status and can't be deleted" }),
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
})

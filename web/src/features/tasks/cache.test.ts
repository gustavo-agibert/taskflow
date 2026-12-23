import { gql } from '@apollo/client'
import { createCache } from '@/lib/apollo'
import { updateTaskLists } from './cache'

const LIST = gql`
  query List($statusId: ID, $search: String, $sort: SortMode) {
    tasks(statusId: $statusId, search: $search, sort: $sort) {
      edges {
        cursor
        node {
          id
          completed
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`

const task = (id: string, completed = false) => ({ __typename: 'Task', id, completed })

function seed(
  variables: { statusId: string | null; search?: string | null; sort: string },
  ids: string[],
) {
  const cache = createCache()
  write(cache, variables, ids)
  return cache
}

function write(
  cache: ReturnType<typeof createCache>,
  variables: object,
  ids: string[],
  hasNextPage = false,
) {
  cache.writeQuery({
    query: LIST,
    variables,
    data: {
      tasks: {
        __typename: 'TaskConnection',
        edges: ids.map((id) => ({ __typename: 'TaskEdge', cursor: `c-${id}`, node: task(id) })),
        pageInfo: { __typename: 'PageInfo', hasNextPage, endCursor: null },
      },
    },
  })
}

const ids = (cache: ReturnType<typeof createCache>, variables: object) =>
  cache
    .readQuery<{ tasks: { edges: { node: { id: string } }[] } }>({ query: LIST, variables })
    ?.tasks.edges.map((e) => e.node.id) ?? null

describe('updateTaskLists', () => {
  const todoManual = { statusId: 'todo', search: null, sort: 'MANUAL' }
  const allManual = { statusId: null, search: null, sort: 'MANUAL' }

  it('removes a deleted task from every list', () => {
    const cache = seed(todoManual, ['1', '2'])
    write(cache, allManual, ['1', '2'])

    updateTaskLists(cache, { kind: 'removed', id: '1' })

    expect(ids(cache, todoManual)).toEqual(['2'])
    expect(ids(cache, allManual)).toEqual(['2'])
  })

  it('moves a task out of its old status list, keeps it in All, and refetches the new one', () => {
    const completedManual = { statusId: 'done', search: null, sort: 'MANUAL' }
    const cache = seed(todoManual, ['1', '2'])
    write(cache, allManual, ['1', '2'])
    write(cache, completedManual, [])

    updateTaskLists(cache, { kind: 'statusChanged', id: '1', statusId: 'done' })

    expect(ids(cache, todoManual)).toEqual(['2'])
    expect(ids(cache, allManual)).toEqual(['1', '2'])
    expect(ids(cache, completedManual)).toBeNull() // dropped: refetched when shown
  })

  it('puts a new task at the top where the API does, and refetches other lists', () => {
    const dueDate = { statusId: null, search: null, sort: 'DUE_DATE' }
    const searched = { statusId: null, search: 'milk', sort: 'MANUAL' }
    const completed = { statusId: 'done', search: null, sort: 'MANUAL' }
    const cache = seed(allManual, ['1'])
    write(cache, dueDate, ['1'])
    write(cache, searched, ['1'])
    write(cache, completed, ['9'])
    const ref = cache.writeFragment({
      fragment: gql`
        fragment New on Task {
          id
          completed
        }
      `,
      data: task('3'),
    })!

    updateTaskLists(cache, { kind: 'added', ref, statusId: 'todo', topOf: ['MANUAL', 'NEWEST'] })

    expect(ids(cache, allManual)).toEqual(['3', '1'])
    expect(ids(cache, dueDate)).toBeNull()
    expect(ids(cache, searched)).toBeNull()
    expect(ids(cache, completed)).toEqual(['9']) // a task in To do never joins Done's list
  })

  it('refetches sorted or searched lists after an edit, and leaves manual lists alone', () => {
    const priority = { statusId: null, search: null, sort: 'PRIORITY' }
    const cache = seed(allManual, ['1'])
    write(cache, priority, ['1'])

    updateTaskLists(cache, { kind: 'edited', id: '1' })

    expect(ids(cache, allManual)).toEqual(['1'])
    expect(ids(cache, priority)).toBeNull()
  })

  it('refetches searched lists on create (the server decides what matches)', () => {
    const searched = { statusId: null, search: 'milk', sort: 'NEWEST' }
    const cache = seed(searched, ['1'])
    const ref = cache.writeFragment({
      fragment: gql`
        fragment S on Task {
          id
          completed
        }
      `,
      data: task('2'),
    })!

    updateTaskLists(cache, { kind: 'added', ref, statusId: 'todo', topOf: ['MANUAL', 'NEWEST'] })

    expect(ids(cache, searched)).toBeNull()
  })

  it('adds a task only once (optimistic layer, then the real response)', () => {
    const cache = seed(allManual, ['1'])
    const ref = cache.writeFragment({
      fragment: gql`
        fragment D on Task {
          id
          completed
        }
      `,
      data: task('2'),
    })!
    const change = { kind: 'added', ref, statusId: 'todo', topOf: ['MANUAL'] } as const

    updateTaskLists(cache, change)
    updateTaskLists(cache, change)

    expect(ids(cache, allManual)).toEqual(['2', '1'])
  })

  it('reorders manual lists, ignores other sorts, and refetches lists missing the anchor', () => {
    const newest = { statusId: null, search: null, sort: 'NEWEST' }
    const pending = { statusId: 'todo', search: null, sort: 'MANUAL' }
    const cache = seed(allManual, ['1', '2', '3'])
    write(cache, newest, ['3', '2', '1'])
    write(cache, pending, ['1', '3']) // 2 is completed, so not here

    updateTaskLists(cache, { kind: 'moved', id: '1', afterId: '2' })

    expect(ids(cache, allManual)).toEqual(['2', '1', '3'])
    expect(ids(cache, newest)).toEqual(['3', '2', '1'])
    expect(ids(cache, pending)).toBeNull()

    updateTaskLists(cache, { kind: 'moved', id: '3', afterId: null })
    expect(ids(cache, allManual)).toEqual(['3', '2', '1'])
  })

  describe('moves on partly loaded lists', () => {
    it('reorders locally when the last loaded row is not involved', () => {
      const cache = createCache()
      write(cache, allManual, ['1', '2', '3'], true)
      updateTaskLists(cache, { kind: 'moved', id: '2', afterId: null })
      expect(ids(cache, allManual)).toEqual(['2', '1', '3'])
    })

    it('refetches when the last loaded row moves (its cursor would be stale)', () => {
      const cache = createCache()
      write(cache, allManual, ['1', '2', '3'], true)
      updateTaskLists(cache, { kind: 'moved', id: '3', afterId: null })
      expect(ids(cache, allManual)).toBeNull()
    })

    it('refetches when a task is dropped after the last loaded row', () => {
      const cache = createCache()
      write(cache, allManual, ['1', '2', '3'], true)
      updateTaskLists(cache, { kind: 'moved', id: '1', afterId: '3' })
      expect(ids(cache, allManual)).toBeNull()
    })

    it('refetches when the task is not loaded but its new neighbour is', () => {
      const cache = seed(allManual, ['1', '2'])
      updateTaskLists(cache, { kind: 'moved', id: '9', afterId: '1' })
      expect(ids(cache, allManual)).toBeNull()
    })

    it('leaves a list alone that holds neither the task nor its neighbour', () => {
      const cache = seed(allManual, ['1', '2'])
      updateTaskLists(cache, { kind: 'moved', id: '9', afterId: '8' })
      expect(ids(cache, allManual)).toEqual(['1', '2'])
    })
  })
})

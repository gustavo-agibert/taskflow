import { changesForEvent } from './liveEvents'

const ref = { __ref: 'Task:1' }
const event = (kind: string, extra: object = {}) =>
  ({
    __typename: 'TaskEvent',
    kind,
    afterId: null,
    task: { __typename: 'Task', id: '1', status: { __typename: 'Status', id: 'S1' } },
    ...extra,
  }) as never

describe('changesForEvent', () => {
  it.each([
    ['CREATED', [{ kind: 'added', ref, statusId: 'S1', topOf: ['MANUAL', 'NEWEST'] }]],
    ['RESTORED', [{ kind: 'added', ref, statusId: 'S1', topOf: ['MANUAL'] }]],
    [
      'UPDATED',
      [
        { kind: 'statusChanged', id: '1', statusId: 'S1' },
        { kind: 'edited', id: '1' },
      ],
    ],
    ['COMPLETED', [{ kind: 'statusChanged', id: '1', statusId: 'S1' }]],
    ['REOPENED', [{ kind: 'statusChanged', id: '1', statusId: 'S1' }]],
    ['DELETED', [{ kind: 'removed', id: '1' }]],
  ])('%s', (kind, expected) => {
    expect(changesForEvent(event(kind), ref)).toEqual(expected)
  })

  it('MOVED carries the new neighbour', () => {
    expect(changesForEvent(event('MOVED', { afterId: '7' }), ref)).toEqual([
      { kind: 'moved', id: '1', afterId: '7' },
    ])
  })

  it('UPDATED with the status unchanged here is an edit only', () => {
    expect(changesForEvent(event('UPDATED'), ref, 'S1')).toEqual([{ kind: 'edited', id: '1' }])
  })
})

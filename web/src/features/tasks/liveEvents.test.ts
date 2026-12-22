import { changeForEvent } from './liveEvents'

const ref = { __ref: 'Task:1' }
const event = (kind: string, extra: object = {}) =>
  ({
    __typename: 'TaskEvent',
    kind,
    afterId: null,
    task: { __typename: 'Task', id: '1', completed: kind === 'COMPLETED' },
    ...extra,
  }) as never

describe('changeForEvent', () => {
  it.each([
    ['CREATED', { kind: 'added', ref, completed: false, topOf: ['MANUAL', 'NEWEST'] }],
    ['RESTORED', { kind: 'added', ref, completed: false, topOf: ['MANUAL'] }],
    ['UPDATED', { kind: 'edited', id: '1' }],
    ['COMPLETED', { kind: 'statusChanged', id: '1', completed: true }],
    ['REOPENED', { kind: 'statusChanged', id: '1', completed: false }],
    ['DELETED', { kind: 'removed', id: '1' }],
  ])('%s', (kind, expected) => {
    expect(changeForEvent(event(kind), ref)).toEqual(expected)
  })

  it('MOVED carries the new neighbour', () => {
    expect(changeForEvent(event('MOVED', { afterId: '7' }), ref)).toEqual({
      kind: 'moved',
      id: '1',
      afterId: '7',
    })
  })
})

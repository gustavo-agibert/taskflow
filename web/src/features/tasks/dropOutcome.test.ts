import { defaultStatuses } from '@/test/mocks'
import { dropOutcome, type Status } from './statuses'

const [todo, doing, done] = defaultStatuses as unknown as Status[]

describe('dropping a card on a column', () => {
  it('moves it where the transition is allowed', () => {
    expect(dropOutcome(todo, doing)).toEqual({ kind: 'move', target: doing })
  })

  it('refuses a move that is not allowed, naming both statuses', () => {
    expect(dropOutcome(done, doing)).toEqual({
      kind: 'refused',
      message: "A task in Done can't move to In progress.",
    })
  })

  it('does nothing outside a column or on its own column', () => {
    expect(dropOutcome(todo, undefined)).toEqual({ kind: 'none' })
    expect(dropOutcome(todo, todo)).toEqual({ kind: 'none' })
  })
})

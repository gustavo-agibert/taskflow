import { afterIdFor } from './reorder'

const ids = ['a', 'b', 'c', 'd']

describe('afterIdFor', () => {
  it.each([
    ['down one', 0, 1, 'b'],
    ['down to the bottom', 0, 3, 'd'],
    ['up one', 2, 1, 'a'],
    ['up to the top', 3, 0, null],
    ['from the middle to the top', 1, 0, null],
    ['from the top to the middle', 0, 2, 'c'],
  ])('%s', (_, from, to, expected) => {
    expect(afterIdFor(ids, from as number, to as number)).toBe(expected)
  })
})

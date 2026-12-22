import { safeRedirectPath } from './redirect'

describe('safeRedirectPath', () => {
  it.each([
    ['/tasks?status=pending', '/tasks?status=pending'],
    ['//evil.example', '/tasks'],
    ['https://evil.example', '/tasks'],
    ['javascript:alert(1)', '/tasks'],
    [undefined, '/tasks'],
    [42, '/tasks'],
  ])('%s → %s', (from, expected) => {
    expect(safeRedirectPath(from)).toBe(expected)
  })
})

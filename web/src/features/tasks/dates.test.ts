import { dueLabel, todayIso } from './dates'

describe('dueLabel', () => {
  const today = '2026-12-22'

  it.each([
    ['2026-12-22', 'Due today'],
    ['2026-12-23', 'Due tomorrow'],
    ['2026-12-21', 'Due yesterday'],
    ['2026-12-19', '3 days overdue'],
    ['2026-12-16', '6 days overdue'],
    ['2026-12-26', 'Due in 4 days'],
  ])('%s → %s', (dueOn, label) => {
    expect(dueLabel(dueOn, today)).toBe(label)
  })

  it('uses a short date further out, adding the year only when it differs', () => {
    expect(dueLabel('2026-12-31', today)).toMatch(/^Due /)
    expect(dueLabel('2026-12-31', today)).not.toMatch(/2026/)
    expect(dueLabel('2027-03-01', today)).toMatch(/2027/)
  })

  it('names the date once a task is a week or more overdue', () => {
    expect(dueLabel('2026-12-15', today)).toMatch(/^Overdue since /)
    expect(dueLabel('2026-12-15', today)).not.toMatch(/2026/)
    expect(dueLabel('2020-01-01', today)).toMatch(/^Overdue since .*2020/)
  })

  it('crosses month and year boundaries by calendar day', () => {
    expect(dueLabel('2027-01-01', '2026-12-31')).toBe('Due tomorrow')
  })
})

describe('todayIso', () => {
  it('formats the local calendar date', () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

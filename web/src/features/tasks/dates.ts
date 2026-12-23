// Due dates are calendar dates ("2026-12-24"), not instants, so all math
// happens on local calendar days to avoid timezone off-by-one errors.

export function todayIso(now = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number)
  const [ty, tm, td] = toIso.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000)
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function dueLabel(dueOn: string, today = todayIso()): string {
  const days = daysBetween(today, dueOn)
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days === -1) return 'Due yesterday'
  // A count stays readable for a week; past that, the date says more.
  if (days < 0 && days > -7) return `${plural(-days, 'day')} overdue`
  if (days < 0) return `Overdue since ${formatDay(dueOn, today)}`
  if (days < 7) return `Due in ${plural(days, 'day')}`
  return `Due ${formatDay(dueOn, today)}`
}

function formatDay(iso: string, today: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const sameYear = iso.slice(0, 4) === today.slice(0, 4)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

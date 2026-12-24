import { useState } from 'react'

// While a list loads for *new* variables (another filter, search or sort),
// keep showing the last result so the page doesn't shrink to a skeleton
// and jump. Only then: a reload of the same list (cache eviction, refetch)
// gets the normal loading state, so focus and drags in the current list
// aren't disturbed; and once the new variables have failed, "Try again"
// doesn't bring back another list.
export function useStaleWhileLoading<T>(
  data: T | undefined,
  error: unknown,
  variables: object,
): { data: T | undefined; stale: boolean } {
  const key = JSON.stringify(variables)
  const [kept, setKept] = useState<{ key: string; data: T } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  // Remembered during render (React's "previous render" pattern).
  if (data !== undefined && (kept?.key !== key || kept.data !== data)) setKept({ key, data })
  if (error && failed !== key) setFailed(key)

  if (data !== undefined) return { data, stale: false }
  if (!error && kept && kept.key !== key && failed !== key) return { data: kept.data, stale: true }
  return { data: undefined, stale: false }
}

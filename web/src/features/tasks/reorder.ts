// Where a drop lands, in the API's terms: the id of the task it now
// follows (null = top). Computed on the visible list, which stays correct
// on a filtered or partly loaded list: the server places the task right
// after that one in the full order.
export function afterIdFor(ids: readonly string[], from: number, to: number): string | null {
  if (from === to || from < 0 || to < 0) return null
  const rest = ids.filter((_, i) => i !== from)
  return to === 0 ? null : rest[to - 1]
}

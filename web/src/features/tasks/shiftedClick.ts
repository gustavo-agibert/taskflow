// A row can vanish on the first click (deleted, or completed in the Pending
// view). The next row then slides up under the pointer, and the second
// click of a double-click or double-tap would delete or complete *that*
// task. So a click is dropped when it lands on a different task from the
// last one, at the same spot, moments later: the user can't have aimed at
// it. Repeat clicks on the same task (untick right after a mistaken tick)
// and clicks elsewhere are untouched. This doesn't rely on `detail`, which
// touch screens don't count. Keyboard activation (detail 0) is skipped.
const SHIFTED_CLICK_MS = 500
const SAME_SPOT_PX = 16
let lastClick: { taskId: string; at: number; x: number; y: number } | null = null

export function isShiftedClick(
  taskId: string,
  event: Pick<MouseEvent, 'detail' | 'clientX' | 'clientY'>,
) {
  if (event.detail === 0) return false
  const now = performance.now()
  const prev = lastClick
  lastClick = { taskId, at: now, x: event.clientX, y: event.clientY }
  return (
    prev !== null &&
    prev.taskId !== taskId &&
    now - prev.at < SHIFTED_CLICK_MS &&
    Math.abs(prev.x - event.clientX) <= SAME_SPOT_PX &&
    Math.abs(prev.y - event.clientY) <= SAME_SPOT_PX
  )
}

// Tests run many clicks at (0, 0) in a row.
export function resetShiftedClick() {
  lastClick = null
}

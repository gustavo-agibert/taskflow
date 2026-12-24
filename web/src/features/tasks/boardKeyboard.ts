import type { CollisionDetection, KeyboardCoordinateGetter, UniqueIdentifier } from '@dnd-kit/core'
import { pointerWithin, rectIntersection } from '@dnd-kit/core'

export type ColumnChoice = { current: UniqueIdentifier | null }

// Left and right jump a dragged card to the next column it may go to
// (forbidden columns, marked data.allowed = false, are skipped), and
// remember that column in `choice`: with no pointer, the drop goes there,
// not to whichever column the much wider card happens to overlap most (a
// collapsed column is only a narrow bar).
export function columnKeyboard(choice: ColumnChoice): KeyboardCoordinateGetter {
  return (event, { context }) => {
    const by = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0
    const { collisionRect, droppableRects, droppableContainers } = context
    if (!by || !collisionRect) return undefined
    const columns = droppableContainers
      .getEnabled()
      .filter((container) => container.data.current?.allowed !== false)
      .flatMap((container) => {
        const rect = droppableRects.get(container.id)
        return rect ? [{ id: container.id, rect }] : []
      })
      .sort((a, b) => a.rect.left - b.rect.left)
    const chosen = columns.find((c) => c.id === choice.current)
    const x = chosen ? chosen.rect.left : collisionRect.left
    const target =
      by > 0
        ? columns.find((c) => c.rect.left > x + 1)
        : columns.findLast((c) => c.rect.left < x - 1)
    if (!target) return undefined
    event.preventDefault()
    choice.current = target.id
    return { x: target.rect.left + 8, y: target.rect.top + 8 }
  }
}

// A pointer drop goes where the pointer is; a keyboard drop to the column
// the arrow keys chose (if it's still a target).
export function dropTarget(choice: ColumnChoice): CollisionDetection {
  return (args) => {
    if (args.pointerCoordinates) return pointerWithin(args)
    const chosen = args.droppableContainers.find(
      (c) => c.id === choice.current && !c.disabled && c.data.current?.allowed !== false,
    )
    if (chosen) return [{ id: chosen.id }]
    const allowed = args.droppableContainers.filter((c) => c.data.current?.allowed !== false)
    return rectIntersection({ ...args, droppableContainers: allowed })
  }
}

import { columnKeyboard, dropTarget, type ColumnChoice } from './boardKeyboard'

// Columns left to right: To do (wide), Done (collapsed, narrow), In progress (wide).
const rect = (left: number, width: number) => ({
  left,
  width,
  top: 100,
  height: 500,
  right: left + width,
  bottom: 600,
})
const RECTS = new Map<string, ReturnType<typeof rect>>([
  ['todo', rect(0, 288)],
  ['done', rect(300, 48)],
  ['doing', rect(360, 288)],
])

function context(enabled: string[], cardLeft = 8) {
  const containers = [...RECTS.keys()].map((id) => ({
    id,
    disabled: false,
    data: { current: { allowed: enabled.includes(id) } },
  }))
  return {
    collisionRect: rect(cardLeft, 288),
    droppableRects: RECTS,
    droppableContainers: Object.assign(containers, {
      getEnabled: () => containers.filter((c) => !c.disabled),
    }),
  }
}

const press = (getter: ReturnType<typeof columnKeyboard>, code: string, ctx: object) =>
  getter(
    { code, preventDefault: () => {} } as KeyboardEvent,
    {
      context: ctx,
      active: 'card',
      currentCoordinates: { x: 0, y: 0 },
    } as never,
  )

describe('columnKeyboard', () => {
  it('jumps column by column, remembering the choice', () => {
    const choice: ColumnChoice = { current: null }
    const keys = columnKeyboard(choice)
    const ctx = context(['done', 'doing'])

    expect(press(keys, 'ArrowRight', ctx)).toEqual({ x: 308, y: 108 })
    expect(choice.current).toBe('done')
    expect(press(keys, 'ArrowRight', ctx)).toEqual({ x: 368, y: 108 })
    expect(choice.current).toBe('doing')
    expect(press(keys, 'ArrowRight', ctx)).toBeUndefined() // nothing further right
    expect(choice.current).toBe('doing')
    expect(press(keys, 'ArrowLeft', ctx)).toEqual({ x: 308, y: 108 })
  })

  it('skips columns the card may not move to', () => {
    const choice: ColumnChoice = { current: null }
    expect(press(columnKeyboard(choice), 'ArrowRight', context(['doing']))).toEqual({
      x: 368,
      y: 108,
    })
    expect(choice.current).toBe('doing')
  })

  it('does nothing with no column to go to, or for other keys', () => {
    const choice: ColumnChoice = { current: null }
    expect(press(columnKeyboard(choice), 'ArrowRight', context([]))).toBeUndefined()
    expect(press(columnKeyboard(choice), 'ArrowDown', context(['done']))).toBeUndefined()
    expect(choice.current).toBeNull()
  })
})

describe('dropTarget', () => {
  const args = (enabled: string[], pointer: boolean) => ({
    ...context(enabled, 300),
    pointerCoordinates: pointer ? { x: 320, y: 300 } : null,
    collisionRect: rect(300, 288), // the wide card overlaps In progress more than Done
    droppableRects: RECTS,
    active: { id: 'card' },
  })

  it('drops a keyboard move on the chosen column, even a narrow collapsed one', () => {
    const collisions = dropTarget({ current: 'done' })(args(['done', 'doing'], false) as never)
    expect(collisions.map((c) => c.id)).toEqual(['done'])
  })

  it('falls back to overlap when the chosen column is no longer a target', () => {
    const collisions = dropTarget({ current: 'done' })(args(['doing'], false) as never)
    expect(collisions[0]?.id).toBe('doing')
  })

  it('drops a pointer move where the pointer is', () => {
    const collisions = dropTarget({ current: 'doing' })(args(['done', 'doing'], true) as never)
    expect(collisions[0]?.id).toBe('done')
  })
})

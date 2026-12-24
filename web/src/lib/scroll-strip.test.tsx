import { render } from '@testing-library/react'
import { useRef } from 'react'
import { keepInView, overflowEdges, useScrollStrip } from './scroll-strip'

// jsdom has no layout: give elements the sizes and boxes a browser would.
function strip({ scrollLeft = 0, clientWidth = 300, scrollWidth = 600 } = {}) {
  const el = document.createElement('nav')
  Object.defineProperties(el, {
    clientWidth: { value: clientWidth, configurable: true },
    scrollWidth: { value: scrollWidth, configurable: true },
  })
  el.scrollLeft = scrollLeft
  el.getBoundingClientRect = () => ({ left: 0, right: clientWidth }) as DOMRect
  return el
}
const at = (left: number, right: number) => {
  const item = document.createElement('a')
  item.getBoundingClientRect = () => ({ left, right }) as DOMRect
  return item
}

describe('overflowEdges', () => {
  it('fades only the edges with more content beyond them', () => {
    expect(overflowEdges(strip({ scrollLeft: 0 }))).toEqual({ left: false, right: true })
    expect(overflowEdges(strip({ scrollLeft: 150 }))).toEqual({ left: true, right: true })
    expect(overflowEdges(strip({ scrollLeft: 300 }))).toEqual({ left: true, right: false })
    expect(overflowEdges(strip({ scrollWidth: 300 }))).toEqual({ left: false, right: false })
  })
})

describe('keepInView', () => {
  it('scrolls the strip so the item clears the fade, and leaves a visible item alone', () => {
    const el = strip({ scrollLeft: 100 })
    keepInView(el, at(250, 290)) // under the right fade (300 - 32)
    expect(el.scrollLeft).toBe(122)
    keepInView(el, at(10, 60)) // under the left fade
    expect(el.scrollLeft).toBe(100)
    keepInView(el, at(100, 150)) // clear: no change
    expect(el.scrollLeft).toBe(100)
  })

  it('never scrolls the page', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    keepInView(strip(), at(280, 320))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})

describe('useScrollStrip', () => {
  function Tabs({ active }: { active: string }) {
    const ref = useRef<HTMLElement>(null)
    const edges = useScrollStrip(ref, '[aria-current=page]', active)
    return (
      <nav ref={ref} data-left={edges.left} data-right={edges.right}>
        <ul>
          {['a', 'b', 'c'].map((id) => (
            <li key={id} id={id} aria-current={id === active ? 'page' : undefined} />
          ))}
        </ul>
      </nav>
    )
  }

  it('reports the edges and reveals the active item when it changes', () => {
    const { container, rerender } = render(<Tabs active="a" />)
    const nav = container.querySelector('nav')!
    Object.defineProperties(nav, {
      clientWidth: { value: 300 },
      scrollWidth: { value: 600 },
    })
    nav.getBoundingClientRect = () => ({ left: 0, right: 300 }) as DOMRect
    container.querySelector<HTMLElement>('#c')!.getBoundingClientRect = () =>
      ({ left: 550, right: 600 }) as DOMRect

    rerender(<Tabs active="c" />)
    expect(nav.scrollLeft).toBe(300) // scrolled to the end (clamped)
    expect(nav.dataset).toMatchObject({ left: 'true', right: 'false' })
  })
})

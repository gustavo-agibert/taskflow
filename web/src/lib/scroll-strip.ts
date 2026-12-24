import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'

export type Edges = { left: boolean; right: boolean }

// The fade width at each edge; the active item is kept this far inside.
export const FADE_PX = 32

export function overflowEdges(el: HTMLElement): Edges {
  // LTR only (the app sets no dir): in RTL scrollLeft runs negative and
  // the edges would swap.
  return {
    left: el.scrollLeft > 1,
    right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
  }
}

// Scrolls only the strip (never the page) so `item` sits clear of the fades.
export function keepInView(el: HTMLElement, item: HTMLElement, pad = FADE_PX) {
  const strip = el.getBoundingClientRect()
  const box = item.getBoundingClientRect()
  if (box.left < strip.left + pad) el.scrollLeft -= strip.left + pad - box.left
  else if (box.right > strip.right - pad) el.scrollLeft += box.right - (strip.right - pad)
}

// A sideways-scrolling strip: which edges have more content beyond them
// (for fades), and the item matching `activeSelector` kept in view. Both
// react to the same things: a change of active item, scrolling, and any
// resize of the strip or its content (tabs gaining counts, a rename, the
// window), so the active item can't drift out of view after it loads.
export function useScrollStrip(
  ref: RefObject<HTMLElement | null>,
  activeSelector: string,
  activeKey: unknown,
): Edges {
  const [edges, setEdges] = useState<Edges>({ left: false, right: false })
  const selector = useRef(activeSelector)
  selector.current = activeSelector

  const sync = useRef((reveal: boolean) => {
    const el = ref.current
    if (!el) return
    const active = reveal ? el.querySelector<HTMLElement>(selector.current) : null
    if (active) keepInView(el, active)
    const next = overflowEdges(el)
    setEdges((e) => (e.left === next.left && e.right === next.right ? e : next))
  }).current

  useLayoutEffect(() => sync(true), [activeKey, sync])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => sync(false)
    el.addEventListener('scroll', onScroll, { passive: true })
    // The strip and its content (observed once: both stay mounted).
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => sync(true))
    observer?.observe(el)
    if (el.firstElementChild) observer?.observe(el.firstElementChild)
    return () => {
      el.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [ref, sync])

  return edges
}

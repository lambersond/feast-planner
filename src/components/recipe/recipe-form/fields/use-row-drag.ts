import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { edgeScroll, gapAt } from './utils'
import type { RowDrag, RowDragging, RowDragOptions } from './types'

// How far a handle's moved before its row's dragged, so a tap moves nothing
const DRAG_AFTER = 6

const ARROWS = new Map<string, -1 | 1>([
  ['ArrowUp', -1],
  ['ArrowDown', 1],
])

// What the list scrolls in, such as a modal's body, or else the page
function scrollerOf(element: Element) {
  for (let up = element.parentElement; up; up = up.parentElement) {
    const { overflowY } = getComputedStyle(up)
    if (overflowY === 'auto' || overflowY === 'scroll') return up
  }
  return document.documentElement
}

// What's on screen of it
function viewOf(scroller: Element) {
  const screen = { top: 0, bottom: globalThis.innerHeight }
  if (scroller === document.documentElement) return screen
  const { top, bottom } = scroller.getBoundingClientRect()
  return {
    top: Math.max(top, screen.top),
    bottom: Math.min(bottom, screen.bottom),
  }
}

function middleOf(row: Element) {
  const { top, height } = row.getBoundingClientRect()
  return top + height / 2
}

/**
 * Drags the rows of a list with a mouse, a finger or a pen, by their
 * handles: the row follows the pointer, the list scrolls near its edges, and
 * the row's dropped in the gap shown once it's let go. The arrow keys move
 * it a place at a time. Rows carry `data-row`, in the element `listRef` is on.
 */
export function useRowDrag({ onDrop, onNudge }: RowDragOptions) {
  const listRef = useRef<HTMLElement>(null)
  const drag = useRef<RowDrag>(undefined)
  const [dragging, setDragging] = useState<RowDragging>()

  // No scrolling on once the list's gone
  useEffect(
    () => () => {
      if (drag.current) cancelAnimationFrame(drag.current.frame)
    },
    [],
  )

  // The row follows the pointer, as far as the list's scrolled too, and the
  // gap it would drop in is shown
  const follow = (current: RowDrag) => {
    const scrolled = current.scroller.scrollTop - current.startScroll
    current.row.style.transform = `translateY(${current.y - current.startY + scrolled}px)`
    const rows = listRef.current?.querySelectorAll('[data-row]') ?? []
    const gap = gapAt(
      [...rows].map(row => middleOf(row)),
      current.from,
      current.y,
    )
    current.gap = gap
    setDragging(was =>
      was?.from === current.from && was.gap === gap
        ? was
        : { from: current.from, gap },
    )
  }

  // Near the top or bottom of what the list scrolls in, it scrolls on its
  // own, a frame at a time, while the row's held there
  const scrollNearEdge = () => {
    const current = drag.current
    if (!current) return
    const by = edgeScroll(viewOf(current.scroller), current.y)
    if (by !== 0) {
      current.scroller.scrollTop += by
      follow(current)
    }
    current.frame = requestAnimationFrame(scrollNearEdge)
  }

  // Lets go of the row, back where it was
  const stop = (current: RowDrag) => {
    cancelAnimationFrame(current.frame)
    current.row.style.transform = ''
    drag.current = undefined
    setDragging(undefined)
  }

  const onPointerDown =
    (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
      const handle = event.currentTarget
      const row = handle.closest<HTMLElement>('[data-row]')
      if (drag.current || !event.isPrimary || event.button !== 0 || !row) {
        return
      }
      // No text's selected on the way, and the keys go to the handle
      event.preventDefault()
      handle.focus({ preventScroll: true })
      handle.setPointerCapture(event.pointerId)
      const scroller = scrollerOf(row)
      drag.current = {
        from: index,
        pointerId: event.pointerId,
        startY: event.clientY,
        y: event.clientY,
        started: false,
        scroller,
        startScroll: scroller.scrollTop,
        row,
        frame: 0,
      }
    }

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (current?.pointerId !== event.pointerId) return
    current.y = event.clientY
    if (!current.started) {
      if (Math.abs(current.y - current.startY) < DRAG_AFTER) return
      current.started = true
      current.frame = requestAnimationFrame(scrollNearEdge)
    }
    follow(current)
  }

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (current?.pointerId !== event.pointerId) return
    stop(current)
    if (current.started && current.gap !== undefined) {
      onDrop(current.from, current.gap)
    }
  }

  // As when the browser takes the touch for itself
  const onPointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (current?.pointerId === event.pointerId) stop(current)
  }

  const onKeyDown =
    (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
      const current = drag.current
      if (current) {
        // Escape lets go of the row where it was, rather than close a modal
        if (event.key !== 'Escape') return
        event.preventDefault()
        stop(current)
        return
      }
      const by = ARROWS.get(event.key)
      if (!by) return
      event.preventDefault()
      onNudge(index, by)
    }

  return {
    listRef,
    /** The row being dragged, and where it would land. */
    dragging,
    /** What the drag handle of the row at `index` does. */
    handle: (index: number) => ({
      onPointerDown: onPointerDown(index),
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onKeyDown: onKeyDown(index),
    }),
    /**
     * Where the row at `index` shows the gap the row being dragged would
     * land in: above the first row, or else below the row before the gap.
     */
    dropLineAt: (index: number) => {
      const gap = dragging?.gap
      if (gap === 0 && index === 0) return 'top' as const
      if (gap === index + 1) return 'bottom' as const
    },
  }
}

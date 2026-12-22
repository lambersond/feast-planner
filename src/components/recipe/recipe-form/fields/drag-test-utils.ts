import { fireEvent } from '@testing-library/react'
import { stubPointerEvents as firePointerEvents } from '@/utils/swipe-test-utils'

// For tests of lists whose rows are dragged by their handles. jsdom has no
// pointer events, which the handles go by, and lays nothing out.

/** How tall `layOutRows` makes each row, in pixels. */
export const ROW = 100

/** Has the page fire pointer events, and capture them, as browsers do. */
export function stubPointerEvents() {
  firePointerEvents()
  Element.prototype.setPointerCapture = jest.fn()
}

/**
 * Lays a list's rows out one under another, from a row's height down: those
 * in `list`, or in the page.
 */
export function layOutRows(list: ParentNode = document) {
  const rows = list.querySelectorAll<HTMLElement>('[data-row]')
  for (const [index, row] of [...rows].entries()) {
    const top = ROW * (index + 1)
    jest
      .spyOn(row, 'getBoundingClientRect')
      .mockReturnValue({ top, bottom: top + ROW, height: ROW } as DOMRect)
  }
}

/** The middle of a row laid out, 1 for the first. */
export const middleOf = (row: number) => ROW * row + ROW / 2

/**
 * Drags the handle of a row laid out, 1 for the first, to `y`, and lets go
 * there, as a mouse or finger does.
 */
export function dragRow(
  handle: HTMLElement,
  row: number,
  y: number,
  pointerType = 'mouse',
) {
  const from = middleOf(row)
  const at = (clientY: number) => ({ pointerId: 1, pointerType, clientY })
  layOutRows(handle.closest('[data-row]')?.parentElement ?? document)
  fireEvent.pointerDown(handle, at(from))
  fireEvent.pointerMove(handle, at((from + y) / 2))
  fireEvent.pointerMove(handle, at(y))
  fireEvent.pointerUp(handle, at(y))
}

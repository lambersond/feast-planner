import { act, fireEvent } from '@testing-library/react'

// For tests of what a finger swipes between, as useTabSwipe does, with fake
// timers. jsdom has no pointer events, which swiping goes by, as dragging
// does, and its events' times don't go by the test's clock, which a swipe's
// speed is read from.

class TestPointerEvent extends MouseEvent {
  pointerId: number
  pointerType: string
  isPrimary: boolean

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? 'mouse'
    this.isPrimary = init.isPrimary ?? true
    Object.defineProperty(this, 'timeStamp', { value: Date.now() })
  }
}

/** Has the page fire pointer events, as browsers do. */
export function stubPointerEvents() {
  globalThis.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent
}

/**
 * Makes the screen wide, from the md breakpoint, or a phone's, and asks for
 * less motion when `reducedMotion` is set.
 */
export function screenIsWide(wide: boolean, reducedMotion = false) {
  jest.mocked(globalThis.matchMedia).mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('reduced-motion') ? reducedMotion : wide,
        media: query,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      }) as never,
  )
}

/** A finger at `x`, `y`, unless `more` says otherwise. */
export const touch = (x: number, y = 300, more: PointerEventInit = {}) => ({
  pointerId: 1,
  pointerType: 'touch',
  clientX: x,
  clientY: y,
  ...more,
})

/**
 * Swipes `dx` across from `x` on `target`, in four moves over `ms`, going
 * `dy` down on the way, and lets go.
 */
export function swipe(
  target: Element,
  dx: number,
  {
    x = 200,
    dy = 0,
    ms = 400,
    ...more
  }: PointerEventInit & { x?: number; dy?: number; ms?: number } = {},
) {
  const at = (part: number) => touch(x + dx * part, 300 + dy * part, more)
  fireEvent.pointerDown(target, at(0))
  for (const part of [0.25, 0.5, 0.75, 1]) {
    act(() => jest.advanceTimersByTime(ms / 4))
    fireEvent.pointerMove(target, at(part))
  }
  fireEvent.pointerUp(target, at(1))
}

/** The panels slide to where they go. */
export const settle = () => act(() => jest.advanceTimersByTime(200))

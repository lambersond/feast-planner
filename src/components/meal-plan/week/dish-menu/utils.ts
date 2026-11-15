import { HOLD_SLOP_PX } from './constants'
import type { Point } from './types'

// A mouse holds to select or drag, so only these open the menu on a hold
const HOLDERS = new Set(['touch', 'pen'])

/** Whether holding a pointer of this kind still on a dish opens its menu. */
export const opensOnHold = (pointerType: string) => HOLDERS.has(pointerType)

/** Whether a pointer moved from `start` to `now` has gone too far to hold. */
export const movedAway = (start: Point, now: Point) =>
  Math.hypot(now.x - start.x, now.y - start.y) > HOLD_SLOP_PX

/** Whether a key opens a menu, as Shift+F10 and the menu key do. */
export const opensMenu = ({
  key,
  shiftKey,
}: {
  key: string
  shiftKey: boolean
}) => key === 'ContextMenu' || (key === 'F10' && shiftKey)

/**
 * Which of a menu's `count` items a key moves to from the one at `index`:
 * the next or the one before with the arrows, round from the ends, or the
 * first or last with Home and End. Undefined for other keys.
 */
export function menuItemAfter(key: string, index: number, count: number) {
  switch (key) {
    case 'ArrowDown': {
      return (index + 1) % count
    }
    case 'ArrowUp': {
      return (index - 1 + count) % count
    }
    case 'Home': {
      return 0
    }
    case 'End': {
      return count - 1
    }
    default: {
      return
    }
  }
}

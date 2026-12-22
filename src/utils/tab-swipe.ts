import type { SwipeEnd, SwipeSample, SwipeSide } from './types'

// How far a touch moves before it's taken for a swipe or a scroll, which it
// then stays to its end
const LOCK_AFTER = 10
// Touches this near the screen's sides are the system's, as Back is
const EDGE = 24
// How far a swipe goes to change tabs, or this share of the panel's width
// where that's less
const DISTANCE = 60
const SHARE = 0.2
// How fast a flick goes, in pixels a millisecond, to change tabs however
// short it is
const FLICK = 0.5
// How long before the end a swipe's speed is read over, in milliseconds
const RECENT = 100
// How far the panel follows a finger past the ends, as a share of its way
const RESISTANCE = 0.3

/**
 * Whether a touch that's moved `dx` sideways and `dy` down is a swipe or a
 * scroll, once it's moved far enough to tell. Straight down a slant is a
 * scroll.
 */
export function directionOf(dx: number, dy: number) {
  if (Math.hypot(dx, dy) < LOCK_AFTER) return
  return Math.abs(dx) > Math.abs(dy) ? 'sideways' : 'vertical'
}

/**
 * Whether a touch at `x` is at the side of a screen `screenWidth` wide,
 * where the system's own swipes are, such as Back.
 */
export const atScreenEdge = (x: number, screenWidth: number) =>
  x < EDGE || x > screenWidth - EDGE

// Left goes on to the next tab, right back to the one before, and past the
// ends there's none
function tabToward<T>(tabs: readonly T[], current: T, dx: number) {
  if (dx === 0) return
  const index = tabs.indexOf(current) + (dx < 0 ? 1 : -1)
  return index >= 0 && index < tabs.length ? tabs[index] : undefined
}

/**
 * How far the panel follows a finger `dx` sideways: all the way toward
 * another tab, and only a little past the ends, which pull it back, or not
 * at all there when it's to stay still at the ends.
 */
export function followOffset<T>(
  tabs: readonly T[],
  current: T,
  dx: number,
  stillAtEnds = false,
) {
  if (tabToward(tabs, current, dx) !== undefined) return dx
  return stillAtEnds ? 0 : dx * RESISTANCE
}

/**
 * The side of `current` that `tab` shows on while a swipe's followed: the
 * tab before it on the left, the one after on the right. The rest don't.
 */
export function sideOf<T>(
  tabs: readonly T[],
  current: T,
  tab: T,
): SwipeSide | undefined {
  const by = tabs.indexOf(tab) - tabs.indexOf(current)
  if (by === -1) return 'before'
  if (by === 1) return 'after'
}

/**
 * How fast a finger was going sideways when it stopped, in pixels a
 * millisecond, from where it was over the last moment. One that stopped
 * before it let go wasn't going at all.
 */
export function velocityOf(samples: readonly SwipeSample[]) {
  const last = samples.at(-1)
  if (!last) return 0
  const first = samples.find(({ t }) => last.t - t <= RECENT) ?? last
  const time = last.t - first.t
  return time > 0 ? (last.x - first.x) / time : 0
}

/**
 * The tab a swipe that's ended leads to, if any: one that ended mostly
 * sideways, having gone far enough or been flicked that way, and not
 * flicked back. There's none past the ends.
 */
export function tabAfterSwipe<T>(
  tabs: readonly T[],
  current: T,
  { dx, dy, velocity, width }: SwipeEnd,
) {
  if (Math.abs(dy) >= Math.abs(dx)) return
  const flicked = Math.abs(velocity) >= FLICK
  if (flicked && Math.sign(velocity) !== Math.sign(dx)) return
  const far = Math.abs(dx) >= Math.min(DISTANCE, width * SHARE)
  return flicked || far ? tabToward(tabs, current, dx) : undefined
}

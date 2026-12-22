import {
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { useMediaQuery } from './use-media-query'
import {
  atScreenEdge,
  directionOf,
  followOffset,
  sideOf,
  tabAfterSwipe,
  velocityOf,
} from '@/utils/tab-swipe'
import type { TabSwipe, TabSwipeOptions } from './types'

// How long the panels take to slide to a tab, or back, in milliseconds
const SLIDE = 200

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

// A mouse drags to select, so only these swipe
const FINGERS = new Set(['touch', 'pen'])

// What a finger moves sideways in, such as a text cursor or a slider's thumb
const SIDEWAYS_CONTROLS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"]'

// Whether a touch on `target` is for what's there: a control moved
// sideways, or something in the panels that scrolls sideways
function movesSideways(target: EventTarget, area: Element) {
  if (!(target instanceof Element)) return false
  if (target.closest(SIDEWAYS_CONTROLS)) return true
  for (let at = target; at !== area; at = at.parentElement ?? area) {
    const { overflowX } = getComputedStyle(at)
    const scrolls = overflowX === 'auto' || overflowX === 'scroll'
    if (scrolls && at.scrollWidth > at.clientWidth) return true
  }
  return false
}

// As a long press does, ready for the finger to move its ends
const selecting = () => document.getSelection()?.isCollapsed === false

/**
 * Swipes between tabs, or anything shown one at a time, with a finger: left
 * to the next, right to the one before. The browser keeps scrolling up and
 * down and zooming, and the system its swipes from the screen's sides. The
 * panels follow the finger, with the tabs either side beside the one shown,
 * then slide to the tab swiped to, or back; with reduced motion, the tab
 * just changes. Past the first and last they give a little, or with
 * `stillAtEnds`, don't move at all. The panels are the children of the
 * element `trackRef` is on, in the tabs' order, and `area` goes on what's
 * swiped.
 */
export function useTabSwipe<T>({
  tabs,
  tab,
  enabled,
  stillAtEnds,
  onSwipe,
}: TabSwipeOptions<T>) {
  const reducedMotion = useMediaQuery(REDUCED_MOTION)
  const trackRef = useRef<HTMLDivElement>(null)
  const swipe = useRef<TabSwipe>(undefined)
  // While the panels slide to where they go, a new touch isn't a swipe
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The click a swipe can end in is the swipe's, not a link's under it
  const swiped = useRef(false)
  // The tabs either side show beside the one shown while it's followed
  const [following, setFollowing] = useState(false)

  useEffect(() => () => clearTimeout(settling.current), [])

  // The panels are back in place, before it's seen, for each tab shown,
  // even one shown as they slide, and once a swipe's no longer followed, as
  // when the tab swiped to has gone. As one starts being followed, they're
  // already in place, and the finger moves them from there
  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return
    track.style.transition = ''
    track.style.transform = ''
  }, [tab, following])

  // The panels slide to `transform`, and once they're there, `then` runs
  const slide = (transform: string, then: VoidFunction) => {
    const track = trackRef.current
    if (track) {
      track.style.transition = `transform ${SLIDE}ms ease-out`
      track.style.transform = transform
    }
    settling.current = setTimeout(() => {
      settling.current = undefined
      then()
    }, SLIDE)
  }

  const springBack = () =>
    slide('', () => {
      setFollowing(false)
      if (trackRef.current) trackRef.current.style.transition = ''
    })

  // Lets go of a swipe without changing tabs, and puts back the panels if
  // they moved
  const release = () => {
    swipe.current = undefined
    if (following) springBack()
  }

  const startsSwipe = (event: PointerEvent<HTMLElement>) =>
    enabled &&
    !settling.current &&
    FINGERS.has(event.pointerType) &&
    event.isPrimary &&
    !atScreenEdge(event.clientX, globalThis.innerWidth) &&
    !movesSideways(event.target, event.currentTarget)

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    swiped.current = false
    // A second finger's to zoom
    if (swipe.current) {
      release()
      return
    }
    if (!startsSwipe(event)) return
    swipe.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      sideways: false,
      samples: [{ x: event.clientX, t: event.timeStamp }],
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = swipe.current
    if (current?.pointerId !== event.pointerId) return
    const dx = event.clientX - current.startX
    current.samples.push({ x: event.clientX, t: event.timeStamp })
    if (!current.sideways) {
      const direction = directionOf(dx, event.clientY - current.startY)
      if (!direction) return
      // A scroll's the browser's, and a finger moving what's selected is
      // the selection's, to the touch's end
      if (direction === 'vertical' || selecting()) {
        swipe.current = undefined
        return
      }
      current.sideways = true
    }
    if (reducedMotion) return
    const offset = followOffset(tabs, tab, dx, stillAtEnds)
    if (!following) {
      // Still at the ends, nothing shows beside it or moves until the finger
      // goes toward a tab
      if (offset === 0) return
      // Beside it at once, not a frame later: where the panels slide to is
      // read from there, and a flick can lift in the same moment
      flushSync(() => setFollowing(true))
    }
    if (trackRef.current) {
      trackRef.current.style.transform = `translateX(${offset}px)`
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = swipe.current
    if (current?.pointerId !== event.pointerId) return
    swipe.current = undefined
    // A tap, or a touch that hadn't gone far
    if (!current.sideways) return
    current.samples.push({ x: event.clientX, t: event.timeStamp })
    const track = trackRef.current
    const next = tabAfterSwipe(tabs, tab, {
      dx: event.clientX - current.startX,
      dy: event.clientY - current.startY,
      velocity: velocityOf(current.samples),
      width: track?.getBoundingClientRect().width ?? 0,
    })
    if (!next) {
      // Panels that never moved stay put, with nothing to wait for
      if (following) springBack()
      return
    }
    swiped.current = true
    if (reducedMotion) {
      onSwipe(next)
      return
    }
    // As far as the tab swiped to is beside the one shown
    const beside = track?.children.item(tabs.indexOf(next))
    const by = beside instanceof HTMLElement ? beside.offsetLeft : 0
    slide(`translateX(${-by}px)`, () => {
      onSwipe(next)
      setFollowing(false)
    })
  }

  // As when the browser takes the touch for a scroll or a zoom
  const onPointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (swipe.current?.pointerId === event.pointerId) release()
  }

  // A link or button under a finger that swiped isn't followed; a keyboard's
  // click, which has no detail, is
  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!swiped.current) return
    swiped.current = false
    if (event.detail === 0) return
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    trackRef,
    /** Which side of the tab shown `name` shows, while a swipe's followed. */
    shownBeside: (name: T) => (following ? sideOf(tabs, tab, name) : undefined),
    /** What the element swiped on does. */
    area: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onClickCapture,
    },
  }
}

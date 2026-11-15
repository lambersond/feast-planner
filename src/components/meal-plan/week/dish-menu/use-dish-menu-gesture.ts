import {
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { LONG_PRESS_MS } from './constants'
import { movedAway, opensMenu, opensOnHold } from './utils'
import type { DishMenuGestureOptions, Press } from './types'

const point = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY })

/**
 * Opens a dish's menu as people ask for it: a right-click, which the popover
 * hears and passes to `setOpen`; a finger or pen held still on the dish for
 * half a second, with a short buzz where phones can; or Shift+F10 or the
 * menu key on it. The click a long press ends in doesn't follow the dish's
 * link, though a tap, a click or Enter still does, and a finger that moves,
 * as to scroll, or a second finger, as to zoom, lets go. While `busy`, it
 * stays shut.
 */
export function useDishMenuGesture({ busy, onOpen }: DishMenuGestureOptions) {
  const [open, setShown] = useState(false)
  const press = useRef<Press>(undefined)
  // A long press opened the menu, or would have but for `busy`, so the
  // click it ends in is the press's
  const held = useRef(false)

  useEffect(() => () => press.current?.cancel(), [])

  const letGo = () => {
    press.current?.cancel()
    press.current = undefined
  }

  const show = () => {
    setShown(true)
    onOpen?.()
  }

  const setOpen = (next: boolean) => {
    if (!next) {
      setShown(false)
      return
    }
    // The browser's own long press, as Android's, opened it mid-press
    if (press.current) {
      letGo()
      held.current = true
    }
    if (!busy) show()
  }

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    held.current = false
    letGo()
    if (!event.isPrimary || !opensOnHold(event.pointerType)) return
    const { pointerId } = event
    const timer = setTimeout(() => {
      letGo()
      held.current = true
      if (busy) return
      if ('vibrate' in navigator) navigator.vibrate(10)
      show()
    }, LONG_PRESS_MS)
    // A second finger lands off the dish as much as on it
    const onOtherPointer = (other: globalThis.PointerEvent) => {
      if (other.pointerId !== pointerId) letGo()
    }
    globalThis.addEventListener('pointerdown', onOtherPointer, true)
    press.current = {
      ...point(event),
      pointerId,
      cancel: () => {
        clearTimeout(timer)
        globalThis.removeEventListener('pointerdown', onOtherPointer, true)
      },
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = press.current
    if (current?.pointerId !== event.pointerId) return
    if (movedAway(current, point(event))) letGo()
  }

  // Lifted, or taken by the browser for a scroll or a zoom
  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (press.current?.pointerId === event.pointerId) letGo()
  }

  // A keyboard's click, which has no detail, follows the link even so
  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!held.current) return
    held.current = false
    if (event.detail === 0) return
    event.preventDefault()
    event.stopPropagation()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!opensMenu(event)) return
    event.preventDefault()
    setOpen(true)
  }

  return {
    open,
    setOpen,
    /** What the dish's link does. */
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onClickCapture,
      onKeyDown,
    },
  }
}

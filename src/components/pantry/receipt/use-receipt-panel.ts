import { type RefObject, useEffect, useRef, useState } from 'react'

/**
 * Whether the Add from a receipt panel is open, and where focus goes once
 * it's closed: back to the button that opens it, or to the add field
 * `fieldRef`, to type what was bought in. The panel shows only while it's
 * open, so closing it throws its photos and ticks away.
 */
export function useReceiptPanel(fieldRef: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Where focus goes once the panel's gone
  const focusNext = useRef<RefObject<HTMLElement | null>>(undefined)

  // After the panel puts focus back on what had it as it opened, which a
  // tap in some browsers doesn't focus
  useEffect(() => {
    if (open) return
    focusNext.current?.current?.focus()
    focusNext.current = undefined
  }, [open])

  const closeTo = (next: RefObject<HTMLElement | null>) => () => {
    focusNext.current = next
    setOpen(false)
  }

  return {
    open,
    buttonRef,
    show: () => setOpen(true),
    close: closeTo(buttonRef),
    typeThemIn: closeTo(fieldRef),
  }
}

import { useEffect, useRef } from 'react'

/**
 * Moves the focus to what a view gives, once, as it shows: its target is
 * asked for then, so it can be an element a ref holds, and nothing moves when
 * there's none, leaving the focus where it is.
 */
export function useArrivalFocus(target: () => HTMLElement | null | undefined) {
  const targetRef = useRef(target)

  useEffect(() => {
    targetRef.current()?.focus()
  }, [])
}

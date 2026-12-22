import { useEffect, useEffectEvent, useState } from 'react'

// How long a message of what was just done shows, with its Undo
const SHOWN_FOR_MS = 8000

/**
 * Clears what was just done once its message has shown long enough, with
 * `onClear`; without it, the message stays. The time waits while a pointer
 * is on the message, starting again once it leaves, and stops for good once
 * its Undo is pressed. `done` is told apart by identity, so something new
 * done shows for the whole time again, even in the same words. What's
 * returned goes on the message and its Undo.
 */
export function useAutoClear(done: object, onClear?: () => void) {
  const [pointerOn, setPointerOn] = useState(false)
  // What Undo was pressed for, which then stays
  const [heldFor, setHeldFor] = useState<object>()
  // Read once the time's up, so the page drawing again, as it does each
  // minute and as buttons get busy, doesn't start the time again
  const clear = useEffectEvent(() => onClear?.())
  const waiting = !onClear || pointerOn || heldFor === done

  useEffect(() => {
    if (waiting) return
    const timer = setTimeout(() => clear(), SHOWN_FOR_MS)
    return () => clearTimeout(timer)
  }, [done, waiting])

  return {
    hold: () => setHeldFor(done),
    onPointerEnter: () => setPointerOn(true),
    onPointerLeave: () => setPointerOn(false),
  }
}

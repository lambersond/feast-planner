import { useEffect, useEffectEvent, useState } from 'react'

// How long a message of what was just done shows, with its Undo
const SHOWN_FOR_MS = 8000

/**
 * Clears what was just done 8 seconds after it's done, by calling `clear`
 * with it; without `done`, nothing clears. The time runs while its message
 * is hidden too, as by another plan or week, so it never comes back once
 * its time is up. It waits while a pointer is on the message, starting
 * again once it leaves, and stops for good once `hold` is called, as when
 * its Undo is pressed. `done` is told apart by identity, so something new
 * done gets the whole time again, even in the same words. `shown` says
 * whether its message is on the page, and `pauseOnPointer` goes on it.
 */
export function useAutoClear<T extends object>(
  done: T | undefined,
  shown: boolean,
  clear: (done: T) => void,
) {
  // What a pointer is on, and what Undo was pressed for, which then stays
  const [pointedAt, setPointedAt] = useState<T>()
  const [held, setHeld] = useState<T>()
  // A message hidden under a pointer gets no leave, so it lets go of it
  if (!shown && pointedAt !== undefined) setPointedAt(undefined)
  // Read once the time's up, so the page drawing again, as it does each
  // minute and as buttons get busy, doesn't start the time again
  const timeUp = useEffectEvent(clear)
  // Nothing to clear, a pointer on it, or Undo pressed for it
  const waiting = done === undefined || [pointedAt, held].includes(done)

  useEffect(() => {
    if (waiting) return
    const timer = setTimeout(() => timeUp(done), SHOWN_FOR_MS)
    return () => clearTimeout(timer)
  }, [done, waiting])

  return {
    hold: () => setHeld(done),
    pauseOnPointer: {
      // Over, not enter: a message drawn under a pointer that's still gets
      // no enter, even once the pointer moves on it
      onPointerOver: () => setPointedAt(done),
      onPointerLeave: () => setPointedAt(undefined),
    },
  }
}

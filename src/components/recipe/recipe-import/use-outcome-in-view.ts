import { useEffect, useRef } from 'react'
import { TOUCH } from '@/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { PasteNotice } from './paste-reader/types'
import type { PasteOutcome } from './types'

/**
 * Brings what the paste box says into view each time it says something:
 * what it read, or why the link field sent the person here. On a computer
 * the focus goes back to the box, ready for the next paste. On a phone or
 * tablet it moves to the one wrapper around what the box says, which is
 * scrolled to, closing the keyboard that would cover it.
 */
export function useOutcomeInView(said: PasteOutcome | PasteNotice | undefined) {
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const outcomeRef = useRef<HTMLDivElement>(null)
  const touch = useMediaQuery(TOUCH)

  useEffect(() => {
    if (!said) return
    if (touch) {
      outcomeRef.current?.focus({ preventScroll: true })
      outcomeRef.current?.scrollIntoView({ block: 'start' })
    } else {
      boxRef.current?.focus()
    }
  }, [said, touch])

  return { boxRef, outcomeRef }
}

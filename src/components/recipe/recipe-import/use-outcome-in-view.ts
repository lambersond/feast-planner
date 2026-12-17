import { useEffect, useRef } from 'react'
import { TOUCH } from './constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { PasteOutcome } from './types'

/**
 * Brings what the paste box says into view each time it says something. On
 * a computer the focus goes back to the box, ready for the next paste. On a
 * phone or tablet it moves to what the box says, which is scrolled to,
 * closing the keyboard that would cover it. Being in the panel, Escape
 * there still closes the box, not the modal.
 */
export function useOutcomeInView(outcome: PasteOutcome | undefined) {
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const outcomeRef = useRef<HTMLDivElement>(null)
  const touch = useMediaQuery(TOUCH)

  useEffect(() => {
    if (!outcome) return
    if (touch) {
      outcomeRef.current?.focus({ preventScroll: true })
      outcomeRef.current?.scrollIntoView({ block: 'start' })
    } else {
      boxRef.current?.focus()
    }
  }, [outcome, touch])

  return { boxRef, outcomeRef }
}

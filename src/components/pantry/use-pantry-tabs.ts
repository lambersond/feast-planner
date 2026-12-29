import { useEffect, useId, useRef, useState } from 'react'
import { PANTRY_COLUMNS } from './constants'
import { WHAT_YOU_CAN_MAKE } from '@/components/pantry-suggestions/constants'
import { useMediaQuery } from '@/hooks/use-media-query'
import type { PantryTab, PantryTabsState } from './types'

/**
 * The pantry page's two tabs on a phone, the pantry and What you can make,
 * opening on the pantry; on a screen wide enough, they're side by side,
 * with no tabs. Arriving by a link to What you can make, as Add a dish
 * has, its tab opens once the pantry `shown`, and its heading takes focus,
 * which scrolls it into view at any width. `headingRef` goes on it.
 */
export function usePantryTabs(shown: boolean) {
  const id = useId()
  const wide = useMediaQuery(PANTRY_COLUMNS)
  const [chosen, setChosen] = useState<PantryTab>('pantry')
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Whether the link's been read, as it's read once, and whether its
  // heading's still to take focus, once its tab shows it
  const linkRead = useRef(false)
  const toFocus = useRef(false)

  // The page waits for the pantry before it shows, so the browser can't
  // go to the heading itself
  useEffect(() => {
    if (!shown || linkRead.current) return
    linkRead.current = true
    if (globalThis.location.hash !== `#${WHAT_YOU_CAN_MAKE}`) return
    toFocus.current = true
    setChosen('make')
  }, [shown])

  useEffect(() => {
    if (!toFocus.current || chosen !== 'make') return
    toFocus.current = false
    headingRef.current?.focus()
  }, [chosen])

  const tabs: PantryTabsState = { id, wide, chosen, choose: setChosen }
  return { tabs, headingRef }
}

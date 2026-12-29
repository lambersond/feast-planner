import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { firstErrorField } from './utils'
import { TOUCH } from '@/constants'
import type { PartTabsOptions } from './types'
import type { RecipePart } from '../utils/types'
import type { SegmentedTabsHandle } from '@/components/common/segmented-tabs'
import type { RecipeFormInput } from '@/schemas/recipe-schema'
import type { FieldErrors } from 'react-hook-form'

/**
 * The form's tabs: the one chosen, those opened so far (Details is open from
 * the start) and the one scroll area their panels share, which each tab
 * opens at the top of. It starts at the title of a recipe written from
 * scratch on a computer, so it's ready to type, and otherwise at the
 * Details tab, opening no on-screen keyboard. `showFirstError` opens the tab
 * with the first error on Save and focuses its field.
 */
export function usePartTabs({ setFocus, focusTitle }: PartTabsOptions) {
  const id = useId()
  const [chosen, setChosen] = useState<RecipePart>('details')
  const [seen, setSeen] = useState<ReadonlySet<RecipePart>>(
    () => new Set(['details']),
  )
  const tabsRef = useRef<SegmentedTabsHandle>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Settled once, as it opens: a pointer that changes after, as a laptop
  // folds into a tablet, doesn't take focus from what's being typed
  useEffect(() => {
    if (focusTitle && !globalThis.matchMedia(TOUCH).matches) setFocus('title')
    else tabsRef.current?.focus()
  }, [focusTitle, setFocus])

  // Each tab opens at its top, though the panels share one scroll area: set
  // before it's painted. A field focused or scrolled to once its tab's
  // chosen still moves it after.
  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [chosen])

  const choose = (part: RecipePart) => {
    setChosen(part)
    setSeen(before => (before.has(part) ? before : new Set(before).add(part)))
  }

  // Shown before it's focused, so the field's in view, on any tab
  const showFirstError = (errors: FieldErrors<RecipeFormInput>) => {
    const first = firstErrorField(errors)
    if (!first) return
    flushSync(() => choose(first.part))
    if (first.name) setFocus(first.name)
  }

  return { id, chosen, seen, choose, showFirstError, tabsRef, scrollRef }
}

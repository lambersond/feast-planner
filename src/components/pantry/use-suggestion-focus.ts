import { type RefObject, useRef, useState } from 'react'
import { HAVE_IT_NAME } from './constants'
import { useRowFocus } from '@/hooks/use-row-focus'
import type { HaveIt, HaveItAdding } from './types'
import type { RecipeNeed } from '@/schemas/types'

// A recipe's Have it buttons, in the order they show
const HAVE_IT = `button[name="${HAVE_IT_NAME}"]`

// Whether focus is still where Have it left it: on what was pressed, or on
// nothing, as once that's gone with what it added; not where the person
// went while it was adding, as the add field or a dialog
const focusStayed = (pressed: Element | null) =>
  [pressed, document.body].includes(document.activeElement ?? document.body)

/**
 * Have it on a recipe's missing thing in What you can make, and where focus
 * goes once it's done: while one's added, it spins and the rest wait; once
 * it's saved and the recipe's counted again, focus goes to that recipe's
 * next Have it, at the same place or the last, or to its title with none
 * left. The recipe may have moved to the other group, so this is for the
 * whole list, on `listRef`, not for a card. When the add fails, focus
 * stays on its Have it. `fallbackRef` takes focus when the recipe's gone.
 * Focus stays where the person moved it while the add was saving.
 */
export function useSuggestionFocus(
  haveIt: HaveIt,
  fallbackRef: RefObject<HTMLElement | null>,
) {
  const listRef = useRef<HTMLDivElement>(null)
  const [adding, setAdding] = useState<HaveItAdding>()
  // The recipe whose card focus goes to, found by its id
  const [recipeId, setRecipeId] = useState<number>()
  const card = `[data-recipe="${recipeId}"]`
  const focusAt = useRowFocus(
    listRef,
    `${card} ${HAVE_IT}`,
    () =>
      listRef.current?.querySelector<HTMLElement>(`${card} a`) ??
      fallbackRef.current,
  )

  const add = async (id: number, need: RecipeNeed, place: number) => {
    // One at a time, so a press on the one being added does nothing
    if (adding) return
    const pressed = document.activeElement
    setAdding({ recipeId: id, match: need.match })
    await haveIt(need.name)
    // Set before the render that stops the spinner, so it's after the
    // recount, which a saved add shows first
    if (focusStayed(pressed)) {
      setRecipeId(id)
      focusAt.current = place
    }
    setAdding(undefined)
  }

  return { listRef, adding, add }
}

import { useState } from 'react'
import { editableIds, pickedIds } from './utils'
import type { RecipeSummary } from '@/schemas/types'

const NONE: ReadonlySet<number> = new Set()

/**
 * Selecting recipes to add labels to: whether the person is (`selecting`),
 * the ones they picked, and of those they can edit, in the library's order
 * (`ids`), how many the recipes `shown` leave out, as the search and tag
 * filter change. Leaving it forgets them.
 */
export function useRecipeSelection(
  recipes: RecipeSummary[],
  shown: RecipeSummary[],
) {
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState(NONE)
  // Only those still in the library, as one may be deleted meanwhile
  const ids = pickedIds(recipes, picked)
  const hidden = ids.length - pickedIds(shown, picked).length

  const toggle = (id: number) => {
    setPicked(current => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  const selectShown = () => {
    setPicked(current => new Set([...current, ...editableIds(shown)]))
  }

  const clear = () => setPicked(NONE)

  const start = () => setSelecting(true)

  const done = () => {
    setSelecting(false)
    setPicked(NONE)
  }

  return {
    selecting,
    picked,
    ids,
    hidden,
    toggle,
    selectShown,
    clear,
    start,
    done,
  }
}

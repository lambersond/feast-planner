import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useState,
} from 'react'
import { useSession } from 'next-auth/react'
import { changedPhrase, filterLeft, labelsKept, relabelEditable } from './utils'
import { useModals } from '@/hooks/use-modals'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { relabelPlan, storageKey } from '@/utils/meal-plan-store'
import type { TagFilterProps } from './types'
import type { RelabelData } from '@/schemas/recipe-schema'
import type { RelabelCounts } from '@/schemas/types'

/**
 * Editing labels across the recipes in its dialog, opened with every label
 * in the library, and what follows a change: `status` says how many recipes
 * changed, and the library loads again. Then a tag filter on a label no
 * recipe has any more goes back to All, with `setTag`, the planner's choices
 * on this device follow, and once no label is left, focus moves to `search`,
 * as the button that edits them goes.
 */
export function useLabelEditing(
  labels: TagFilterProps['counts'],
  setTag: Dispatch<SetStateAction<string | undefined>>,
  search: RefObject<HTMLInputElement | null>,
) {
  const { openModal } = useModals()
  const library = useRecipes()
  const { refreshRecipes, setRecipes } = useDataApis()
  const { data: session } = useSession()
  const [status, setStatus] = useState('')

  // The library once labels changed: loaded again, or, when it can't be,
  // changed here as the server changed it, so it doesn't show what's gone
  const reload = async (change: RelabelData) => {
    const reloaded = await refreshRecipes()
    if (reloaded) return reloaded
    const relabeled = relabelEditable(library, change)
    setRecipes(relabeled)
    return relabeled
  }

  const onChanged = (change: RelabelData, { changed }: RelabelCounts) => {
    setStatus(changedPhrase(changed))
    void reload(change).then(recipes => {
      setTag(tag => filterLeft(tag, recipes))
      relabelPlan(
        storageKey(session?.user?.id),
        change,
        labelsKept(change.from, recipes),
      )
      if (recipes.every(recipe => recipe.tags.length === 0)) {
        search.current?.focus()
      }
    })
  }

  const edit = () => {
    // Cleared, so the same words said again after another change are heard
    setStatus('')
    openModal('EditLabelsModal', { labels, onChanged })
  }

  return { status, edit }
}

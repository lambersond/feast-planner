import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useState,
} from 'react'
import { useSession } from 'next-auth/react'
import {
  addedPhrase,
  addToEditable,
  changedPhrase,
  filterLeft,
  labelsKept,
  relabelEditable,
} from './utils'
import { useModals } from '@/hooks/use-modals'
import { useDataApis, useRecipes } from '@/hooks/use-recipes'
import { relabelPlan, storageKey } from '@/utils/meal-plan-store'
import { tagsAToZ } from '@/utils/tags'
import type { TagFilterProps } from './types'
import type { AddLabelsData, RelabelData } from '@/schemas/recipe-schema'
import type {
  AddLabelsCounts,
  RecipeSummary,
  RelabelCounts,
} from '@/schemas/types'

/**
 * Editing labels across the recipes in its dialog, opened with every label
 * in the library, or adding them to some recipes (`add`) in another, and
 * what follows: `status` says how many recipes changed, and the library
 * loads again. After an edit, a tag filter on a label no recipe has any
 * more goes back to All, with `setTag`, the planner's choices on this device
 * follow, and once no label is left, focus moves to `search`, as the button
 * that edits them goes.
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
  // changed here as the server changed it (`changeHere`), so it shows what
  // they have
  const reload = async (
    changeHere: (recipes: RecipeSummary[]) => RecipeSummary[],
  ) => {
    const reloaded = await refreshRecipes()
    if (reloaded) return reloaded
    const changed = changeHere(library)
    setRecipes(changed)
    return changed
  }

  const onChanged = (change: RelabelData, { changed }: RelabelCounts) => {
    setStatus(changedPhrase(changed))
    void reload(recipes => relabelEditable(recipes, change)).then(recipes => {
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

  const onAdded = (change: AddLabelsData, { changed }: AddLabelsCounts) => {
    setStatus(addedPhrase(changed))
    void reload(recipes => addToEditable(recipes, change))
  }

  const edit = () => {
    // Cleared, so the same words said again after another change are heard
    setStatus('')
    openModal('EditLabelsModal', { labels, onChanged })
  }

  const add = (recipeIds: number[]) => {
    setStatus('')
    openModal('AddLabelsModal', {
      recipeIds,
      labels: tagsAToZ(labels.map(({ tag }) => tag)),
      onAdded,
    })
  }

  return { status, edit, add }
}

import { useMemo, useState } from 'react'
import {
  footerNotes,
  groupSuggestions,
  pantryIdeasPrompt,
  soonRows,
  suggestionsState,
} from './utils'
import { useRecipeNeeds } from '@/components/pantry-suggestions/use-recipe-needs'
import {
  countRecipes,
  hasFresh,
  needsTooMany,
  suggestionsFrom,
} from '@/components/pantry-suggestions/utils'
import { useDataApis, useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import type { PantryItem } from '@/schemas/types'

// Nothing in the pantry before it loads: the same each time, so what's
// worked out from it isn't worked out again
const NO_ITEMS: PantryItem[] = []

/**
 * What the pantry page suggests from `items` on `today`: What you can make's
 * groups and the notes under them, Use soon's rows, and what the panel
 * shows, with the pantry to copy for the person's own AI, for new ideas.
 * The recipe needs load once the pantry has something that isn't always
 * here and the library has recipes, and stay loaded after that, whatever
 * the pantry has: everything's counted from the pantry the page holds, so
 * a change to it recounts at once, with nothing more to load. They load
 * again, quietly, once a recipe pasted from that AI is saved, so it's
 * counted too. `retry` loads them again after they failed, or the library,
 * when that's what failed.
 */
export function usePantrySuggestions(
  items: PantryItem[] | undefined,
  today: string,
) {
  const library = useRecipes()
  const libraryStatus = useRecipesStatus()
  const { reloadRecipes } = useDataApis()
  const kept = items ?? NO_ITEMS
  const fresh = hasFresh(kept)
  const wanted = fresh && library.length > 0
  // Whether they've been asked for, so taking out the last thing that isn't
  // always here, and putting it back, asks for nothing more: only coming
  // back to the page, a household change or Try again does
  const [asked, setAsked] = useState(false)
  if (wanted && !asked) setAsked(true)
  const needs = useRecipeNeeds(asked || wanted)

  const counted = useMemo(
    () => countRecipes(needs.needs, library, kept, today),
    [needs.needs, library, kept, today],
  )
  const suggested = useMemo(() => suggestionsFrom(counted), [counted])
  const tooMany = useMemo(
    () => counted.filter(suggestion => needsTooMany(suggestion)),
    [counted],
  )
  const groups = useMemo(
    () => groupSuggestions(suggested, today),
    [suggested, today],
  )
  const soon = useMemo(
    () => soonRows(kept, suggested, tooMany, today),
    [kept, suggested, tooMany, today],
  )
  const notes = useMemo(
    () => footerNotes(needs.needs, counted, tooMany.length, needs.partial),
    [needs.needs, counted, tooMany, needs.partial],
  )
  const prompt = useMemo(() => pantryIdeasPrompt(kept, today), [kept, today])

  const retry = () => {
    if (libraryStatus === 'error') void reloadRecipes()
    else needs.retry()
  }

  return {
    state: suggestionsState(
      fresh,
      libraryStatus,
      library.length,
      needs.status,
      suggested.length,
    ),
    groups,
    soon,
    notes,
    ideas: { prompt, onSaved: needs.reload },
    retry,
  }
}

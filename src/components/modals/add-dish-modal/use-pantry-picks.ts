import { useMemo } from 'react'
import { matches } from './utils'
import { useCountedRecipes } from '@/components/pantry-suggestions/use-counted-recipes'
import {
  pantryNote,
  suggestionsFrom,
} from '@/components/pantry-suggestions/utils'
import { useNow } from '@/hooks/use-now'
import { toDateKey } from '@/utils/meal-schedule'
import type { PantryPick, PantryPicksState } from './types'
import type {
  LoadedPantry,
  NeedsStatus,
} from '@/components/pantry-suggestions/types'

// The most recipes offered from the pantry, so the modal stays calm
const MODAL_ROWS = 3

const HIDDEN: PantryPicksState = { status: 'hidden' }

// What From your pantry shows: nothing while the pantry loads, as an empty
// one offers nothing, or why it can't load; nothing when the pantry has
// nothing to count, so the needs aren't asked for; then as the needs are,
// or the recipes it offers, or nothing when none are
function stateOf(
  pantry: LoadedPantry,
  offline: boolean,
  needs: NeedsStatus,
  picks: PantryPick[],
): PantryPicksState {
  if (pantry.status === 'loading' && !offline) return HIDDEN
  if (pantry.status !== 'ready') {
    return { status: offline ? 'offline' : pantry.status }
  }
  if (needs === 'ready') {
    return picks.length > 0 ? { status: 'ready', picks } : HIDDEN
  }
  return needs === 'idle' ? HIDDEN : { status: needs }
}

/**
 * The recipes From your pantry offers once `enabled`, for an empty meal:
 * the best few by what the pantry has, as suggestions rank them, of those
 * with the words searched for, each with what the pantry has of it. The
 * pantry loads first, and the recipe needs only when it has something
 * that isn't always here, as staples alone suggest nothing. Nothing's kept
 * of the needs offline, so without a connection they wait for one.
 */
export function usePantryPicks(
  enabled: boolean,
  words: string,
): PantryPicksState {
  const today = toDateKey(useNow())
  const { pantry, needs, counted, offline } = useCountedRecipes(enabled, today)
  const suggestions = useMemo(() => suggestionsFrom(counted), [counted])

  if (!enabled) return HIDDEN
  const picks = suggestions
    .filter(({ recipe }) => matches(recipe, words))
    .slice(0, MODAL_ROWS)
    .map(suggestion => ({
      recipe: suggestion.recipe,
      note: pantryNote(suggestion, today),
    }))
  return stateOf(pantry, offline, needs.status, picks)
}

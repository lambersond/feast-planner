import { useEffect, useMemo, useState } from 'react'
import { matches, pantryNote } from './utils'
import { useRecipeNeeds } from '@/components/pantry-suggestions/use-recipe-needs'
import {
  countRecipes,
  suggestionsFrom,
} from '@/components/pantry-suggestions/utils'
import { useOffline } from '@/hooks/use-connectivity'
import { useNow } from '@/hooks/use-now'
import { useRecipes } from '@/hooks/use-recipes'
import { isAppOffline } from '@/utils/connectivity-store'
import { toDateKey } from '@/utils/meal-schedule'
import { fetchPantry } from '@/utils/pantry-api'
import type { ModalPantry, PantryPick, PantryPicksState } from './types'
import type { NeedsStatus } from '@/components/pantry-suggestions/types'
import type { PantryItem } from '@/schemas/types'

// The most recipes offered from the pantry, so the modal stays calm
const MODAL_ROWS = 3

const HIDDEN: PantryPicksState = { status: 'hidden' }
const FAILED: ModalPantry = { status: 'error' }

// Nothing in the pantry before it loads: the same each time, so what's
// worked out from it isn't worked out again
const NO_ITEMS: PantryItem[] = []

// What From your pantry shows: nothing while the pantry loads, as an empty
// one offers nothing, or why it can't load; nothing when the pantry has
// nothing to count, so the needs aren't asked for; then as the needs are,
// or the recipes it offers, or nothing when none are
function stateOf(
  pantry: ModalPantry,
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
  const library = useRecipes()
  const offline = useOffline()
  const [pantry, setPantry] = useState<ModalPantry>({ status: 'loading' })

  // Loaded again as the connection comes and goes, so offline it's the
  // copy saved before, if there is one, and once back, as it is now
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetchPantry(today).then(
      ({ items }) => {
        if (!cancelled) setPantry({ status: 'ready', items })
      },
      () => {
        // Offline, it loads once the connection's back, and once loaded,
        // what shows stays
        if (cancelled || isAppOffline()) return
        setPantry(shown => (shown.status === 'ready' ? shown : FAILED))
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, today, offline])

  const items = pantry.status === 'ready' ? pantry.items : NO_ITEMS
  const needs = useRecipeNeeds(enabled && items.some(item => !item.always))
  const suggestions = useMemo(
    () => suggestionsFrom(countRecipes(needs.needs, library, items, today)),
    [needs.needs, library, items, today],
  )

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

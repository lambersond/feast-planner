import { useMemo } from 'react'
import { usePantryItems } from './use-pantry-items'
import { useRecipeNeeds } from './use-recipe-needs'
import { countRecipes, hasFresh } from './utils'
import { useOffline } from '@/hooks/use-connectivity'
import { useRecipes } from '@/hooks/use-recipes'
import type { PantryItem } from '@/schemas/types'

// Nothing in the pantry before it loads: the same each time, so what's
// worked out from it isn't worked out again
const NO_ITEMS: PantryItem[] = []

/**
 * Every recipe in the library counted against the pantry as of `today`,
 * once `enabled`: the pantry loads first, then the recipe needs, only once
 * it has something that isn't always here, `fresh`, as staples alone count
 * nothing, and while `withNeeds`, so the pantry alone can load, as to know
 * whether it's empty. With the pantry and the needs as they load, and
 * whether the app knows it's offline, to say where counting is.
 */
export function useCountedRecipes(
  enabled: boolean,
  today: string,
  withNeeds = true,
) {
  const library = useRecipes()
  const offline = useOffline()
  const pantry = usePantryItems(enabled, today)
  const items = pantry.status === 'ready' ? pantry.items : NO_ITEMS
  const fresh = hasFresh(items)
  const needs = useRecipeNeeds(enabled && withNeeds && fresh)
  const counted = useMemo(
    () => countRecipes(needs.needs, library, items, today),
    [needs.needs, library, items, today],
  )
  return { pantry, fresh, needs, counted, offline }
}

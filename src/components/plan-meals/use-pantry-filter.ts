import { useMemo } from 'react'
import {
  candidatesFor,
  notesByRecipe,
  pantryStatus,
  quietNotes,
} from './utils/pantry'
import { useCountedRecipes } from '@/components/pantry-suggestions/use-counted-recipes'
import type { PantryFilter } from './types'
import type { RecipeSummary } from '@/schemas/types'

// No notes before the recipes are counted: the same each time, so what's
// worked out from them isn't worked out again
const NO_NOTES: string[] = []
const NO_PICK_NOTES: ReadonlyMap<number, string> = new Map()

/**
 * The recipes to pick from, of the `matches` for the tags, as the pantry
 * choice `filter` narrows them on `today`; where counting them is, and the
 * notes on what isn't counted once it's done. Nothing loads with any
 * recipe. With a pantry choice the pantry loads, then the recipe needs,
 * only once it has something that isn't always here, and every recipe in
 * the library is counted against it, so changing the tags or the choice
 * counts nothing again. Until counted there's nothing to pick from, so a
 * remembered choice is never quietly dropped. `pickNotes` says what the
 * pantry has of each recipe the choice keeps, by id, once counted. `retry`
 * loads the needs again after they failed.
 */
export function usePantryFilter(
  filter: PantryFilter,
  matches: RecipeSummary[],
  today: string,
) {
  const on = filter !== 'any'
  const { pantry, fresh, needs, counted, offline } = useCountedRecipes(
    on,
    today,
  )
  const status = pantryStatus(on, pantry.status, offline, fresh, needs.status)
  const ready = status === 'ready'
  const pickNotes = useMemo(
    () =>
      ready && filter !== 'any'
        ? notesByRecipe(filter, counted, today)
        : NO_PICK_NOTES,
    [ready, filter, counted, today],
  )
  return {
    status,
    candidates: candidatesFor(matches, filter, ready ? counted : undefined),
    notes: ready
      ? quietNotes(filter, needs.needs, counted, matches, needs.partial)
      : NO_NOTES,
    pickNotes,
    retry: needs.retry,
  }
}

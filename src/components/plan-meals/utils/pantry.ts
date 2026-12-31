import { PANTRY_FACTORS, PANTRY_UNCHECKED } from '../constants'
import {
  CHECKING_PANTRY,
  OLDEST_NOT_CHECKED,
  SERVING_NOT_COUNTED,
} from '@/components/pantry-suggestions/constants'
import { pantryNote, usesFresh } from '@/components/pantry-suggestions/utils'
import type { PantryStatus, PantryStrength } from '../types'
import type {
  LoadedPantry,
  NeedsStatus,
  Suggestion,
} from '@/components/pantry-suggestions/types'

/**
 * Where counting the recipes against the pantry is, at the `stop` chosen:
 * nothing to count once the pantry's loaded with only what's always here,
 * `fresh` being whether it has more, whatever the stop; not counted at Not
 * at all; then checking while the pantry or the needs load, unless
 * offline; and not checked when either failed, or for want of a
 * connection.
 */
export function pantryStatus(
  stop: PantryStrength,
  pantry: LoadedPantry['status'],
  offline: boolean,
  fresh: boolean,
  needs: NeedsStatus,
): PantryStatus {
  if (pantry === 'ready' && !fresh) return 'empty'
  if (stop === 'not-at-all') return 'off'
  if (pantry === 'loading') return offline ? 'unchecked' : 'checking'
  if (pantry === 'error') return 'unchecked'
  if (needs === 'ready') return 'ready'
  if (needs === 'error' || needs === 'offline') return 'unchecked'
  return 'checking'
}

/**
 * How much likelier the pantry makes a recipe to be picked at the `stop`
 * chosen, by what it has of it, `counted`: 1 at Not at all, for a recipe
 * not counted, and for one using nothing at home that isn't always here;
 * otherwise more the more of what it needs is at home, by the stop's
 * factor, so everything at home against nothing is 2, 4 or 10 times.
 */
export function pantryWeight(stop: PantryStrength, counted?: Suggestion) {
  if (!counted || !usesFresh(counted) || counted.needed <= 0) return 1
  const share = Math.min(1, Math.max(0, counted.atHome / counted.needed))
  return 1 + PANTRY_FACTORS[stop] * share
}

/**
 * How likely the pantry makes each recipe to be picked at the `stop`
 * chosen (pantryWeight), of the recipes `counted` against it.
 */
export function weighByPantry(stop: PantryStrength, counted: Suggestion[]) {
  const byId = new Map(
    counted.map(suggestion => [suggestion.recipe.id, suggestion]),
  )
  return (recipe: { id: number }) => pantryWeight(stop, byId.get(recipe.id))
}

/**
 * What the pantry has of each recipe `counted` against it that uses
 * something at home that isn't always here, on `today`, by recipe id, in
 * From your pantry's words, as "7 of 9 at home · Missing dried oregano and
 * lemon juice".
 */
export function atHomeNotes(
  counted: Suggestion[],
  today: string,
): ReadonlyMap<number, string> {
  return new Map(
    counted
      .filter(suggestion => usesFresh(suggestion))
      .map(suggestion => [suggestion.recipe.id, pantryNote(suggestion, today)]),
  )
}

// What's said by the picks while the pantry's checked, or when it couldn't be
const LINES: Partial<Record<PantryStatus, string>> = {
  checking: CHECKING_PANTRY,
  unchecked: PANTRY_UNCHECKED,
}

/**
 * What's said of the pantry by the picks, as "Checking your pantry", or
 * nothing when it's counted or doesn't count.
 */
export const pantryLine = (status: PantryStatus) => LINES[status]

const UNCHECKED_NOTES = [PANTRY_UNCHECKED]
const NO_NOTES: string[] = []

/**
 * The notes under picking: once the recipes are counted against the
 * pantry, that things for serving and water aren't, and when the oldest
 * recipes weren't read, `partial`, that they weren't checked; or that the
 * pantry couldn't be checked; or none. No recipe is left out at any stop,
 * so none says one is.
 */
export function panelNotes(status: PantryStatus, partial: boolean) {
  if (status === 'unchecked') return UNCHECKED_NOTES
  if (status !== 'ready') return NO_NOTES
  return partial
    ? [SERVING_NOT_COUNTED, OLDEST_NOT_CHECKED]
    : [SERVING_NOT_COUNTED]
}

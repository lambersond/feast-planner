import { unpicked } from './picks'
import {
  CHECKING_PANTRY,
  OLDEST_NOT_CHECKED,
  PANTRY_OFFLINE,
} from '@/components/pantry-suggestions/constants'
import {
  needsTooMany,
  notIncludedNotes,
  pantryNote,
  suggestionsFrom,
  usesFresh,
} from '@/components/pantry-suggestions/utils'
import { PANTRY_NOT_CHECKED, PANTRY_NOT_LOADED } from '@/utils/pantry-api'
import type {
  PantryChoiceOn,
  PantryFilter,
  PantryFilterStatus,
  PickedMeal,
} from '../types'
import type {
  LoadedPantry,
  NeedsStatus,
  Suggestion,
} from '@/components/pantry-suggestions/types'
import type { RecipeNeeds, RecipeSummary } from '@/schemas/types'

/**
 * Where counting the recipes against the pantry is, for a pantry choice
 * `on`: the pantry loading or failed, unless offline, which says so either
 * way; nothing to count when it has only what's always here, `fresh` being
 * whether it has more, as then the needs aren't asked for; then as the
 * needs are.
 */
export function pantryStatus(
  on: boolean,
  pantry: LoadedPantry['status'],
  offline: boolean,
  fresh: boolean,
  needs: NeedsStatus,
): PantryFilterStatus {
  if (!on) return 'off'
  if (pantry === 'loading') return offline ? 'offline' : 'checking'
  if (pantry === 'error') return offline ? 'offline' : 'not-loaded'
  if (!fresh) return 'empty'
  if (needs === 'ready') return 'ready'
  if (needs === 'error') return 'not-checked'
  if (needs === 'offline') return 'offline'
  return 'checking'
}

// The recipes counted that a pantry choice keeps: those using something at
// home that isn't always here, however much else they're missing; of
// those, the ones the pantry suggests, missing a few things at most; or of
// those, the ones missing nothing
function qualifying(filter: PantryChoiceOn, counted: Suggestion[]) {
  if (filter === 'some-at-home') {
    return counted.filter(suggestion => usesFresh(suggestion))
  }
  const suggested = suggestionsFrom(counted)
  return filter === 'all-at-home'
    ? suggested.filter(({ missing }) => missing.length === 0)
    : suggested
}

/**
 * The recipes to pick from, of the `matches` for the tags, as the pantry
 * choice `filter` narrows them, by the recipes `counted` against it: all
 * of them with any recipe, and none until they're counted. They're the
 * library's own, in its order, so a pick is found among them.
 */
export function candidatesFor(
  matches: RecipeSummary[],
  filter: PantryFilter,
  counted?: Suggestion[],
): RecipeSummary[] {
  if (filter === 'any') return matches
  if (!counted) return []
  const kept = new Set(
    qualifying(filter, counted).map(({ recipe }) => recipe.id),
  )
  return matches.filter(({ id }) => kept.has(id))
}

/**
 * What the pantry has of each recipe the pantry choice `filter` keeps, of
 * those `counted` against it on `today`, by recipe id, in From your
 * pantry's words, as "7 of 9 at home · Missing dried oregano and lemon
 * juice".
 */
export function notesByRecipe(
  filter: PantryChoiceOn,
  counted: Suggestion[],
  today: string,
): ReadonlyMap<number, string> {
  return new Map(
    qualifying(filter, counted).map(suggestion => [
      suggestion.recipe.id,
      pantryNote(suggestion, today),
    ]),
  )
}

// What's said in place of how many recipes match, while they can't be
// picked from for a pantry choice, and why
const WAITING: Partial<Record<PantryFilterStatus, string>> = {
  checking: CHECKING_PANTRY,
  empty: 'Add what you have at home to your pantry first',
  offline: PANTRY_OFFLINE,
  'not-loaded': PANTRY_NOT_LOADED,
  'not-checked': PANTRY_NOT_CHECKED,
}

/**
 * Why the planner can't pick yet for a pantry choice, as "Checking your
 * pantry", or nothing when it can: with any recipe, or once counted.
 */
export const pantryLine = (status: PantryFilterStatus) => WAITING[status]

/**
 * The notes under how many recipes match, once they're counted for a
 * pantry choice `filter`, of only the `matches` for the tags: what isn't
 * counted, with how many use something at home but need too many things
 * only when missing a few things is the choice, as that's why they're left
 * out; and when the oldest recipes weren't read, that they weren't checked.
 */
export function quietNotes(
  filter: PantryFilter,
  needs: RecipeNeeds['recipes'],
  counted: Suggestion[],
  matches: RecipeSummary[],
  partial: boolean,
) {
  const ids = new Set(matches.map(({ id }) => id))
  const tooMany =
    filter === 'few-missing'
      ? counted.filter(
          suggestion =>
            ids.has(suggestion.recipe.id) && needsTooMany(suggestion),
        ).length
      : 0
  const notes = notIncludedNotes(needs, ids, tooMany)
  if (partial) notes.push(OLDEST_NOT_CHECKED)
  return notes
}

/**
 * Whether the rest can be picked from the other recipes with the tags:
 * once the pantry choice is counted, `status`, and the picks hold every
 * recipe it keeps with room for more, `ranOut`, while some of the
 * `matches` for the tags aren't picked. Not with no picks, as there's
 * nothing to keep.
 */
export const canPickRest = (
  status: PantryFilterStatus,
  ranOut: boolean,
  picks: PickedMeal[],
  matches: RecipeSummary[],
) =>
  status === 'ready' &&
  ranOut &&
  picks.length > 0 &&
  unpicked(picks, matches).length > 0

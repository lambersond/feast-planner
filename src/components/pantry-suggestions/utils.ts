import { MAX_MISSING } from './constants'
import { byMatch } from '@/utils/item-match'
import { expiryState, firstToExpire } from '@/utils/pantry-items'
import type { Suggestion } from './types'
import type {
  PantryItem,
  RecipeNeed,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

// One recipe's needs against the pantry's things by match. A need is at
// home when a thing has its match, and always here when any of those is.
// The first of them to expire says whether it's soon to, unless it's
// always here, or past it, as At home says of the list's line: a thing
// past its date still counts as at home, and is named even when it's
// always here, as At home names it
function countRecipe(
  recipe: RecipeSummary,
  needs: RecipeNeed[],
  kept: Map<string, PantryItem[]>,
  today: string,
): Suggestion {
  const counted: Suggestion = {
    recipe,
    needed: needs.length,
    atHome: 0,
    used: 0,
    missing: [],
    soon: [],
    past: [],
  }
  for (const need of needs) {
    const things = kept.get(need.match)
    if (!things) {
      counted.missing.push(need)
      continue
    }
    counted.atHome += 1
    const always = things.some(thing => thing.always)
    if (!always) counted.used += 1

    const first = firstToExpire(things)
    const state = expiryState(first?.expiresOn, today)
    if (first && (state === 'past' || (state === 'soon' && !always))) {
      counted[state].push({ name: first.name, expiresOn: first.expiresOn })
    }
  }
  return counted
}

/**
 * Each recipe of the library that the needs are for, counted against the
 * pantry's things on `today`: how many things it needs, how many of those
 * are at home, and of those how many aren't always here; what's missing;
 * and what it uses that's soon to expire, or past it. Things pair by match,
 * as At home pairs them with the list's lines. Needs for a recipe the
 * library hasn't, as one deleted since, are left out.
 */
export function countRecipes(
  recipes: RecipeNeeds['recipes'],
  library: RecipeSummary[],
  items: PantryItem[],
  today: string,
): Suggestion[] {
  const kept = byMatch(items)
  const known = new Map(library.map(recipe => [recipe.id, recipe]))
  return recipes.flatMap(({ recipeId, needs }) => {
    const recipe = known.get(recipeId)
    return recipe ? [countRecipe(recipe, needs, kept, today)] : []
  })
}

// Whether a recipe is suggested: it uses something that isn't always here,
// so staples alone never do, and is missing a few things at most
const isSuggested = ({ used, missing }: Suggestion) =>
  used > 0 && missing.length <= MAX_MISSING

// The earliest day what a recipe uses soon expires, or none
const soonest = ({ soon }: Suggestion) => firstToExpire(soon)?.expiresOn

// The recipe using what expires sooner first, and those using nothing soon
// to expire last
function bySoonest(a: Suggestion, b: Suggestion) {
  const [first, second] = [soonest(a), soonest(b)]
  if (first === second) return 0
  if (first === undefined) return 1
  if (second === undefined) return -1
  return first.localeCompare(second)
}

// Everything at home first; then what uses nothing past its date; then
// what uses what expires soonest, as once something's missing it's a shop
// either way, so not wasting what's there comes before missing less; then
// missing fewest, using most, and A to Z
const inOrder = (a: Suggestion, b: Suggestion) =>
  Number(a.missing.length > 0) - Number(b.missing.length > 0) ||
  Number(a.past.length > 0) - Number(b.past.length > 0) ||
  bySoonest(a, b) ||
  a.missing.length - b.missing.length ||
  b.used - a.used ||
  a.recipe.title.localeCompare(b.recipe.title, 'en', { sensitivity: 'base' })

/**
 * The recipes to suggest from the pantry, of those counted: each uses
 * something in it that isn't always here, and is missing a few things at
 * most. Everything at home first, then the rest, each with what uses
 * anything past its date last, then by what expires soonest, missing
 * fewest, using most, and title.
 */
export const suggestionsFrom = (counted: Suggestion[]) =>
  counted.filter(suggestion => isSuggested(suggestion)).toSorted(inOrder)

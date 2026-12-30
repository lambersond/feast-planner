import { MAX_MISSING } from './constants'
import { byMatch } from '@/utils/item-match'
import { listOf } from '@/utils/list-of'
import { byName, expiryState, firstToExpire } from '@/utils/pantry-items'
import {
  expiredPhrase,
  namesAtStart,
  namesPhrase,
} from '@/utils/pantry-messages'
import type { DatedThing, Suggestion } from './types'
import type {
  PantryItem,
  RecipeNeed,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

// The pantry's things a need is at home by: those with its match, or else
// those with the first of its swaps the pantry has, in their order, saying
// whether they're a swap. None when it isn't at home
function thingsFor(need: RecipeNeed, kept: Map<string, PantryItem[]>) {
  for (const match of [need.match, ...(need.swaps ?? [])]) {
    const things = kept.get(match)
    if (things) return { things, swapped: match !== need.match }
  }
}

// One recipe's needs against the pantry's things by match. A need is at
// home when a thing has its match, or else one of its swaps (thingsFor),
// and always here when any of those is. The first of them to expire says
// whether it's soon to, unless it's always here, or past it, as At home
// says of the list's line: a thing past its date still counts as at home,
// and is named even when it's always here, as At home names it. A need at
// home by a swap is said with that thing, the first to expire when any
// has a date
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
    swapped: [],
  }
  for (const need of needs) {
    const found = thingsFor(need, kept)
    if (!found) {
      counted.missing.push(need)
      continue
    }
    const { things, swapped } = found
    counted.atHome += 1
    const always = things.some(thing => thing.always)
    if (!always) counted.used += 1

    const first = firstToExpire(things)
    if (swapped) {
      const using = (first ?? things[0]).name
      counted.swapped.push({ insteadOf: need.name, using })
    }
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
 * what it uses that's soon to expire, or past it; and what's at home only
 * by a swap, with what it uses instead. Things pair by match, as At home
 * pairs them with the list's lines, and a need with none of its own by
 * its swaps, in order. Needs for a recipe the library hasn't, as one
 * deleted since, are left out.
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

/**
 * Whether the pantry has something that isn't always here, as only then can
 * a recipe be suggested from it: staples alone never get one suggested.
 */
export const hasFresh = (items: PantryItem[]) =>
  items.some(item => !item.always)

/**
 * Whether a recipe uses something in the pantry that isn't always here, so
 * staples alone never count, however much else it's missing.
 */
export const usesFresh = ({ used }: Suggestion) => used > 0

// Whether a recipe is suggested: it uses something that isn't always here,
// and is missing a few things at most
const isSuggested = (suggestion: Suggestion) =>
  usesFresh(suggestion) && suggestion.missing.length <= MAX_MISSING

/**
 * Whether a recipe uses something in the pantry that isn't always here, but
 * is missing too many other things to be suggested.
 */
export const needsTooMany = (suggestion: Suggestion) =>
  usesFresh(suggestion) && suggestion.missing.length > MAX_MISSING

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

// Whether a recipe has everything at home, some of it only by a swap
const madeWithSwap = ({ missing, swapped }: Suggestion) =>
  missing.length === 0 && swapped.length > 0

// Everything at home first, made as written before made with a swap, as
// only then does a swap set it apart; then what uses nothing past its
// date; then what uses what expires soonest, as once something's missing
// it's a shop either way, so not wasting what's there comes before missing
// less; then missing fewest, using most, and A to Z
const inOrder = (a: Suggestion, b: Suggestion) =>
  Number(a.missing.length > 0) - Number(b.missing.length > 0) ||
  Number(madeWithSwap(a)) - Number(madeWithSwap(b)) ||
  Number(a.past.length > 0) - Number(b.past.length > 0) ||
  bySoonest(a, b) ||
  a.missing.length - b.missing.length ||
  b.used - a.used ||
  a.recipe.title.localeCompare(b.recipe.title, 'en', { sensitivity: 'base' })

/**
 * The recipes to suggest from the pantry, of those counted: each uses
 * something in it that isn't always here, and is missing a few things at
 * most. Everything at home first, made as written before made with a
 * swap, then the rest, each with what uses anything past its date last,
 * then by what expires soonest, missing fewest, using most, and title.
 */
export const suggestionsFrom = (counted: Suggestion[]) =>
  counted.filter(suggestion => isSuggested(suggestion)).toSorted(inOrder)

/**
 * How much of what a recipe needs is at home, as suggestions say it on the
 * pantry page and in Add a dish: "All 6 at home" when nothing's missing, or
 * "7 of 9 at home", and "1 of 1 at home" for the one thing it needs.
 */
export const atHomePhrase = ({
  needed,
  atHome,
  missing,
}: Pick<Suggestion, 'needed' | 'atHome' | 'missing'>) =>
  missing.length === 0 && needed > 1
    ? `All ${needed} at home`
    : `${atHome} of ${needed} at home`

// What a recipe uses that's past its date, by the pantry's names, as
// "Spinach expired yesterday", or "Spinach and feta are past their date"
// when they expired on different days
function pastPart(past: DatedThing[], today: string) {
  const names = namesAtStart(past.map(({ name }) => name))
  const days = new Set(past.map(({ expiresOn }) => expiresOn))
  return days.size === 1
    ? `${names} ${expiredPhrase(past[0].expiresOn, today)}`
    : `${names} are past their date`
}

/**
 * What a recipe uses in place of what it needs, as the pantry names the
 * thing and the list names the need, each in the middle of a sentence, as
 * the pantry says them (namesPhrase): "Using ground turkey for ground
 * beef", or "Using ground turkey for ground beef and margarine for butter".
 */
export const swapsPhrase = (swapped: Suggestion['swapped']) =>
  `Using ${listOf(
    swapped.map(
      ({ using, insteadOf }) =>
        `${namesPhrase([using])} for ${namesPhrase([insteadOf])}`,
    ),
  )}`

/**
 * What the pantry has of a recipe on `today`, as From your pantry and the
 * planner's picks say it: how much of what it needs is at home
 * (atHomePhrase); what it uses in place of what it needs (swapsPhrase);
 * what's missing, as the list names it, A to Z, or past a few just how
 * many things (namesPhrase); and what it uses that's past its date, as the
 * pantry names it. Such as "All 6 at home", "All 2 at home · Using ground
 * turkey for ground beef", "7 of 9 at home · Missing dried oregano and
 * lemon juice · Spinach expired yesterday", or "1 of 6 at home · Missing 5
 * things".
 */
export function pantryNote(suggestion: Suggestion, today: string) {
  const { missing, past, swapped } = suggestion
  const parts = [atHomePhrase(suggestion)]
  if (swapped.length > 0) parts.push(swapsPhrase(swapped))
  if (missing.length > 0) {
    parts.push(
      `Missing ${namesPhrase(missing.toSorted(byName).map(({ name }) => name))}`,
    )
  }
  if (past.length > 0) parts.push(pastPart(past, today))
  return parts.join(' · ')
}

// The notes that say how many recipes are left out, and why
function leftOutNotes(tooMany: number, unlisted: number, uncounted: number) {
  const notes: string[] = []
  if (tooMany === 1) {
    notes.push(`1 more recipe needs more than ${MAX_MISSING} things.`)
  } else if (tooMany > 1) {
    notes.push(`${tooMany} more recipes need more than ${MAX_MISSING} things.`)
  }
  if (unlisted === 1) {
    notes.push('1 recipe doesn’t list ingredients, so it’s not included.')
  } else if (unlisted > 1) {
    notes.push(
      `${unlisted} recipes don’t list ingredients, so they’re not included.`,
    )
  }
  if (uncounted === 1) {
    notes.push('1 recipe has nothing to count, so it’s not included.')
  } else if (uncounted > 1) {
    notes.push(
      `${uncounted} recipes have nothing to count, so they’re not included.`,
    )
  }
  return notes
}

/**
 * The notes on what isn't counted, of the recipes with `recipeIds` that the
 * needs are for: how many use something in the pantry but need too many
 * things, `tooMany`; how many don't list ingredients, and how many list
 * only what isn't counted, as garnish; then, always last, that things for
 * serving and water aren't counted.
 */
export function notIncludedNotes(
  needs: RecipeNeeds['recipes'],
  recipeIds: ReadonlySet<number>,
  tooMany: number,
) {
  const shown = needs.filter(({ recipeId }) => recipeIds.has(recipeId))
  const notes = leftOutNotes(
    tooMany,
    shown.filter(({ listed }) => !listed).length,
    shown.filter(({ listed, needs }) => listed && needs.length === 0).length,
  )
  notes.push('Things for serving and water aren’t counted.')
  return notes
}

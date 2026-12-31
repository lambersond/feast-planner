import {
  EXTRA_WORDS,
  NEVER_BOUGHT,
  OPTIONAL_HEADINGS,
  OPTIONAL_WORDS,
} from './constants'
import { pantryMatch } from './pantry'
import { PANTRY_LIMITS } from '@/constants'
import { matchKey, shoppingItems } from '@/server/shopping-list'
import type { KeptSwap, RecipeLine } from './types'
import type { RecipeNeed } from '@/schemas/types'

// Text's words in lower case, with a space either side, so a phrase is
// found only as whole words: " for serving " in "Parsley, for serving"
const wordsOf = (text: string) =>
  ` ${text
    .toLowerCase()
    .replaceAll(/[^\p{L}]+/gu, ' ')
    .trim()} `

// Where what's said of more than the recipe needs starts, to the end
const EXTRA = new RegExp(` (?:${EXTRA_WORDS.join('|')}) .*$`)

// Whether a text says its line is optional, but not when that's said only
// of more of it, as "Parmesan, plus more for serving" still needs some
const saysOptional = (text: string) => {
  const words = wordsOf(text).replace(EXTRA, ' ')
  return OPTIONAL_WORDS.some(phrase => words.includes(` ${phrase} `))
}

// Whether a line is optional: its amount, name or section heading says so,
// as "Parsley, for serving" or the section "For serving:" do, or its
// section is just "Garnish", "Garnishes" or "Toppings"
function isOptional({ quantity, name, section }: RecipeLine) {
  const heading = section ?? ''
  return (
    [quantity, name, heading].some(text => saysOptional(text)) ||
    OPTIONAL_HEADINGS.some(only => wordsOf(heading) === ` ${only} `)
  )
}

// Whether Have it can add the need by its name, so the pantry then has it:
// a name the pantry can keep, which it pairs as the need does. Not a
// recipe's "1 pepper", named "Pepper", which the pantry keeps as black
// pepper
const canAdd = (name: string, match: string) =>
  name.length <= PANTRY_LIMITS.length && pantryMatch(name) === match

/**
 * A recipe's counted lines as the shopping list would buy them, in one run
 * over them all, as a line's keys don't depend on the others: each match
 * with its first key and name and the lines behind it, and each line's
 * matches, by its place among the lines given. A line that isn't counted
 * gives none.
 */
export function linesByMatch(lines: RecipeLine[]) {
  const counted = lines.flatMap((line, place) =>
    isOptional(line)
      ? []
      : [{ quantity: line.quantity, name: line.name, recipe: '', meal: place }],
  )
  const byMatch = new Map<
    string,
    { key: string; name: string; lines: Set<number> }
  >()
  const matchesOf = lines.map(() => new Set<string>())
  for (const { key, name, meals } of shoppingItems(counted)) {
    const match = matchKey(key)
    const found = byMatch.get(match) ?? { key, name, lines: new Set() }
    byMatch.set(match, found)
    for (const place of meals) {
      found.lines.add(place)
      matchesOf[place].add(match)
    }
  }
  return { byMatch, matchesOf }
}

/**
 * The matches of the swaps each line offers, by its place, in its order,
 * each matched as the line is, with the line's amount, which goes for them
 * too: "chopped parsley" on "1/4 cup chopped cilantro" is parsley, and
 * "pepper" on "1 red bell pepper" isn't black pepper. One run over them
 * all, given each line's matches from linesByMatch. Only a line that gives
 * one need offers any, as which need a "salt and pepper" line's are for
 * can't be told. A swap that gives no match, as "Fresh", or more than one,
 * gives '', which is to be left out.
 */
export function offersOf(lines: RecipeLine[], matchesOf: Set<string>[]) {
  const swaps = lines.flatMap(({ quantity, swaps = [] }, place) =>
    matchesOf[place].size === 1
      ? swaps.map(name => ({ place, quantity, name }))
      : [],
  )
  const matches = swaps.map(() => new Set<string>())
  const bought = shoppingItems(
    swaps.map(({ quantity, name }, at) => ({
      quantity,
      name,
      recipe: '',
      meal: at,
    })),
  )
  for (const { key, meals } of bought) {
    for (const at of meals) matches[at].add(matchKey(key))
  }
  const offers = lines.map((): string[] => [])
  for (const [at, { place }] of swaps.entries()) {
    const [match = ''] = matches[at].size === 1 ? matches[at] : []
    offers[place].push(match)
  }
  return offers
}

// The swaps the recipe offers for a need, by their matches, in the order
// its first line behind it gives them: those every counted line behind it
// offers, as "or margarine" on both butter lines
function offeredFor(behind: Set<number>, offers: string[][]) {
  const [first = [], ...rest] = [...behind]
    .toSorted((a, b) => a - b)
    .map(place => offers[place])
  return first.filter(swap => rest.every(offer => offer.includes(swap)))
}

// What a kitchen uses instead of a need, by its match, as it keeps it for
// the recipe: by the need's match when kept, made again from it, as the
// pantry makes its matches on every read
const keptFor = (match: string, kept: readonly Omit<KeptSwap, 'name'>[]) =>
  kept
    .filter(({ insteadOf }) => matchKey(insteadOf) === match)
    .map(({ use }) => pantryMatch(use))

// A need's swaps, in the order given, once each, leaving out any that say
// nothing of what a thing is, as "Fresh", or that are the need itself
const swapsOf = (match: string, swaps: string[]) =>
  [...new Set(swaps)].filter(swap => swap !== '' && swap !== match)

/**
 * What a recipe needs, from its ingredient lines, to count against a
 * pantry: its lines as the shopping list would buy them, named as it names
 * them, once for each match the pantry pairs them by, the first, so
 * "Kosher salt" and "salt to taste" count once, and "salt and pepper"
 * twice. Optional lines, as garnish and what it's served with, and water,
 * which is never bought, aren't counted. Each says whether Have it can add
 * it by its name, and, when there are any, the matches of what will do
 * instead, in order: the swap the kitchen keeps for it (`kept`), a pantry
 * name, matched as the pantry matches its things, then the swaps the recipe
 * offers on every counted line behind it, matched as their line is. Empty
 * when nothing is counted.
 */
export function recipeNeeds(
  lines: RecipeLine[],
  kept: readonly Omit<KeptSwap, 'name'>[] = [],
): RecipeNeed[] {
  const { byMatch, matchesOf } = linesByMatch(lines)
  const offers = offersOf(lines, matchesOf)
  return [...byMatch]
    .filter(([, { key }]) => !NEVER_BOUGHT.has(key))
    .map(([match, { name, lines: behind }]) => {
      const swaps = swapsOf(match, [
        ...keptFor(match, kept),
        ...offeredFor(behind, offers),
      ])
      return {
        match,
        name,
        canAdd: canAdd(name, match),
        ...(swaps.length > 0 ? { swaps } : {}),
      }
    })
}

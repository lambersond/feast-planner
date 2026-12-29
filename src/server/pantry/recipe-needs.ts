import {
  EXTRA_WORDS,
  NEVER_BOUGHT,
  OPTIONAL_HEADINGS,
  OPTIONAL_WORDS,
} from './constants'
import { pantryMatch } from './pantry'
import { PANTRY_LIMITS } from '@/constants'
import { matchKey, shoppingItems } from '@/server/shopping-list'
import type { RecipeLine } from './types'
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
 * What a recipe needs, from its ingredient lines, to count against a
 * pantry: its lines as the shopping list would buy them, named as it names
 * them, once for each match the pantry pairs them by, the first, so
 * "Kosher salt" and "salt to taste" count once, and "salt and pepper"
 * twice. Optional lines, as garnish and what it's served with, and water,
 * which is never bought, aren't counted. Each says whether Have it can add
 * it by its name. Empty when nothing is counted.
 */
export function recipeNeeds(lines: RecipeLine[]): RecipeNeed[] {
  const counted = lines
    .filter(line => !isOptional(line))
    .map(({ quantity, name }) => ({ quantity, name, recipe: '', meal: 0 }))

  const firsts = new Map<string, { key: string; name: string }>()
  for (const { key, name } of shoppingItems(counted)) {
    const match = matchKey(key)
    if (!firsts.has(match)) firsts.set(match, { key, name })
  }
  return [...firsts]
    .filter(([, { key }]) => !NEVER_BOUGHT.has(key))
    .map(([match, { name }]) => ({ match, name, canAdd: canAdd(name, match) }))
}

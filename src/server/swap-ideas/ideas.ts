import 'server-only'
import { createHash } from 'node:crypto'
import {
  ALLERGENS,
  GOALS,
  HOW_TO_WORDS,
  ONE,
  RULES,
  SWAP_IDEAS_VERSION,
  WHOLE,
} from './constants'
import { RECIPE_LIMITS, SWAP_IDEA_LIMITS as LIMITS } from '@/constants'
import { couldBeFood, cutTo, plainText, visibleName } from '@/server/ai'
import { pantryMatch } from '@/server/pantry'
import type {
  RawIdea,
  RawIdeas,
  SentRecipe,
  SwapIdeaLine,
  SwapIdeasRecipe,
} from './types'
import type { SwapIdea, SwapIdeasAsk, SwapIdeasRequest } from '@/schemas/types'

// An allergen named as left out, as "gluten-free" or "dairy free"
const ALLERGEN_FREE = new RegExp(
  String.raw`\b(?:${ALLERGENS.join('|')})[\s-]*free\b`,
  'iu',
)
// A name that starts by saying what to do, as "Less sugar" or "Use honey"
const HOW_TO = new RegExp(String.raw`^(?:${HOW_TO_WORDS.join('|')})\b`, 'iu')
// Two foods, as "chicken or vegetable broth", which pairs with neither
const EITHER = /\sor\s/iu

/**
 * A recipe as it's sent to AI: its title, and its first lines, each its
 * amount and name, without what can't be seen and with single spaces, cut
 * to a length without splitting a character. Sections, steps and swaps
 * aren't sent, so changing them doesn't change what's asked.
 */
export function sentOf(recipe: SwapIdeasRecipe): SentRecipe {
  return {
    title: cutTo(plainText(recipe.title), RECIPE_LIMITS.title),
    lines: recipe.ingredients
      .slice(0, LIMITS.lines)
      .map(({ quantity, name }) =>
        cutTo(plainText(`${quantity} ${name}`), LIMITS.lineLength),
      ),
    cut: recipe.ingredients.length > LIMITS.lines,
  }
}

/**
 * The key an answer is kept by: the same for the same ask about the same
 * words, whoever asks, and another once the instructions' version, the
 * goal, the line asked about or the words sent change.
 */
export function ideasKey(sent: SentRecipe, ask: SwapIdeasAsk) {
  const asked = [
    SWAP_IDEAS_VERSION,
    ask.goal,
    ask.line ?? 'whole recipe',
    sent.title,
    sent.lines,
  ]
  return createHash('sha256').update(JSON.stringify(asked)).digest('base64url')
}

/**
 * Whether the lines an ask is about are still those the page that asked
 * has, by name: the one asked about, or the first ones for the whole
 * recipe. Not once one's been changed, moved or removed since the page
 * loaded, as in another tab, as its ideas would then show under, and be
 * kept for, lines they aren't for.
 */
export function sameLines(
  recipe: SwapIdeasRecipe,
  { line, names }: SwapIdeasRequest,
) {
  const now = recipe.ingredients.slice(
    line ?? 0,
    line === undefined ? LIMITS.lines : line + 1,
  )
  return (
    now.length === names.length &&
    now.every(({ name }, at) => name === names[at])
  )
}

/** What AI is given to read: only the recipe, its lines numbered from 1. */
export function promptOf(sent: SentRecipe) {
  const lines = sent.lines.map((line, at) => `${at + 1}. ${line}`)
  return `Recipe: ${sent.title}\n\nIngredients:\n${lines.join('\n')}`
}

/** AI's fixed instructions: the rules, then the goal, then the ask. */
export function instructionsOf(ask: SwapIdeasAsk) {
  const asked = ask.line === undefined ? WHOLE : ONE(ask.line)
  return [RULES, GOALS[ask.goal], asked].join('\n')
}

// The line an idea is for, counted from 0, if it's one of those sent and,
// for one ingredient, the one asked about. AI numbers them from 1, and may
// give a number that isn't whole
function lineOf({ line }: RawIdea, ask: SwapIdeasAsk, sent: number) {
  const place = Math.round(line) - 1
  const isSent = Number.isInteger(place) && place >= 0 && place < sent
  if (!isSent || (ask.line !== undefined && place !== ask.line)) return
  return place
}

// Whether a name could be one food's, as a recipe names it: a few words,
// with no "or", not saying what to do, never free of an allergen, and
// nothing that can't be food, such as a price or a web address
const isFoodName = (name: string) =>
  name.length <= LIMITS.nameLength &&
  name.split(' ').length <= LIMITS.nameWords &&
  !EITHER.test(name) &&
  !HOW_TO.test(name) &&
  !ALLERGEN_FREE.test(name) &&
  couldBeFood(name)

// An idea's name as it's shown, with what the pantry pairs it by, if it
// could be a food's that the pantry can pair
function foodOf(written: string) {
  const use = visibleName(written)
  const match = pantryMatch(use)
  return isFoodName(use) && match ? { use, match } : undefined
}

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean)

// Whether a name has a word the line's name doesn't, as "Low-sodium chicken
// broth" has on a line of chicken broth, and "Chicken broth" hasn't on one
// of "chicken broth, divided"
function addsAWord(name: string, lineName: string) {
  const line = new Set(wordsOf(lineName))
  return wordsOf(name).some(word => !line.has(word))
}

// Whether a name pairs as one of the swaps the recipe offers on a line, by
// their own pantry matches, as a garnish or "salt and pepper" line's are,
// which aren't matched as the line is: "Fresh chives" as "chives"
const isOwnSwap = (match: string, swaps: string[]) =>
  swaps.some(swap => pantryMatch(visibleName(swap)) === match)

// What an idea is to its line, if it's worth showing: on a line with one
// need, a lighter version of the line's own food, which only a healthier
// idea can be, and which the pantry counts as that food already, or
// another food, which can be kept in place of the need; on a line without
// one, neither, as the pantry doesn't count the line on its own. Nothing
// for the line's own food otherwise, for a swap the recipe offers on the
// line already, and, for the whole recipe, for one on a line without one
// need
function standingOf(
  { use, match }: { use: string; match: string },
  ask: SwapIdeasAsk,
  line: SwapIdeaLine,
): Pick<SwapIdea, 'insteadOf' | 'countsAs'> | undefined {
  const same = line.matches.includes(match)
  if (same && !(ask.goal === 'healthier' && addsAWord(use, line.name))) return
  if (line.offered.includes(match) || isOwnSwap(match, line.swaps)) return
  if (!line.need) return ask.line === undefined ? undefined : {}
  return same ? { countsAs: match } : { insteadOf: line.need }
}

// What makes a healthier idea so. Other options' reasons are ignored
const reasonOf = (raw: RawIdea, ask: SwapIdeasAsk) =>
  ask.goal === 'healthier' && raw.reason !== 'none'
    ? { reason: raw.reason }
    : {}

const howOf = (raw: RawIdea) => (raw.how === 'none' ? {} : { how: raw.how })

// One idea as it's shown, if it passes the check
function checked(
  raw: RawIdea,
  ask: SwapIdeasAsk,
  lines: SwapIdeaLine[],
): SwapIdea | undefined {
  const place = lineOf(raw, ask, lines.length)
  const food = foodOf(raw.use)
  if (place === undefined || !food) return
  // A healthier idea says what makes it so
  if (ask.goal === 'healthier' && raw.reason === 'none') return
  const standing = standingOf(food, ask, lines[place])
  if (!standing) return
  return {
    line: place,
    use: food.use,
    ...reasonOf(raw, ask),
    ...howOf(raw),
    ...standing,
  }
}

/**
 * The ideas in AI's answer worth showing, for the lines sent, in the order
 * it gave them: each a short name of one food, which the pantry can pair,
 * for the line asked about, and, when healthier, saying what makes it so.
 * The line's own food is left out, unless it's a lighter version, as are
 * the swaps the recipe offers on it already, and, for the whole recipe,
 * ideas for a line without one need, which couldn't be kept. One for each
 * thing the pantry pairs by, and for the whole recipe one for each line,
 * sorted by line. Run on every answer shown, kept ones too, so a better
 * check applies to them all.
 */
export function checkIdeas(
  raw: RawIdeas,
  ask: SwapIdeasAsk,
  lines: SwapIdeaLine[],
): SwapIdea[] {
  const whole = ask.line === undefined
  const matches = new Set<string>()
  const places = new Set<number>()
  const ideas: SwapIdea[] = []
  for (const each of raw.ideas) {
    const idea = checked(each, ask, lines)
    if (!idea) continue
    const match = pantryMatch(idea.use)
    if (matches.has(match) || (whole && places.has(idea.line))) continue
    matches.add(match)
    places.add(idea.line)
    ideas.push(idea)
  }
  if (!whole) return ideas.slice(0, LIMITS.perLine)
  return ideas.slice(0, LIMITS.perRecipe).toSorted((a, b) => a.line - b.line)
}

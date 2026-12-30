import { YOUR_SWAPS } from './constants'
import { PRIVACY_CONTACT, SITE_URL } from '@/constants'
import { methodInTitle, methodsOf } from '@/utils/cooking-methods'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { listOf } from '@/utils/list-of'
import { namesAtStart, namesPhrase } from '@/utils/pantry-messages'
import type {
  FactsRecipe,
  LinesSwaps,
  RecipeMethodChoice,
  SwapValues,
} from './types'
import type { RecipeDetail, SwapToSave, YourSwapsView } from '@/schemas/types'

/** The facts a recipe gives, by label, leaving out those it doesn't. */
export function factsOf(recipe: FactsRecipe) {
  return [
    ['Prep', formatMinutes(recipe.prepTime)],
    ['Cook', formatMinutes(recipe.cookTime)],
    ['Total', formatMinutes(totalMinutes(recipe))],
    ['Servings', recipe.servings ? String(recipe.servings) : ''],
    [
      'Calories',
      recipe.calories
        ? `${recipe.calories.toLocaleString('en-US')} a serving`
        : '',
    ],
  ].filter(([, value]) => value)
}

// The ways to cook a recipe that gives more than one, such as Instant Pot
// and stovetop, worked out from its steps' sections as it's shown, so
// recipes saved before get them too
export function methodChoiceOf(
  recipe: RecipeDetail,
): RecipeMethodChoice | undefined {
  const methods = methodsOf(recipe.steps)
  if (!methods) return

  const { name } =
    methodInTitle(recipe.title, methods.methods) ?? methods.methods[0]
  return { methods, defaultMethod: name }
}

// How many steps show with each of the ways, for the steps' tab
export function countsOf({
  methods: { before, methods, after },
}: RecipeMethodChoice) {
  return methods.map(({ name, steps }) => ({
    name,
    count: before.length + steps.length + after.length,
  }))
}

/**
 * The other ingredients a line offers instead, as its page says them under
 * it, as recipes write them: "or plain yogurt, or crème fraîche". Empty for
 * none.
 */
export function orPhrase(swaps: readonly string[] = []) {
  return swaps.map(swap => `or ${swap}`).join(', ')
}

/**
 * A swap the person's kitchen keeps, as it reads under its line: "Your
 * swap: Ground chicken", naming the need on a line that gives more than
 * one, "Your swap: White pepper for black pepper".
 */
export function yourSwapLine({ use, for: need }: LinesSwaps[number][number]) {
  return need
    ? `Your swap: ${use} for ${namesPhrase([need])}`
    : `Your swap: ${use}`
}

/** What each Your swaps box starts with: what's kept for its need, if any. */
export const valuesOf = (needs: YourSwapsView['needs']): SwapValues =>
  Object.fromEntries(needs.map(({ match, use }) => [match, use ?? '']))

/**
 * The swaps to keep, from what's typed in each box, in the recipe's order:
 * each trimmed, leaving out the empty ones.
 */
export function swapsToSave(
  needs: YourSwapsView['needs'],
  values: SwapValues,
): SwapToSave[] {
  return needs.flatMap(({ match }) => {
    const use = values[match]?.trim()
    return use ? [{ insteadOf: match, use }] : []
  })
}

/**
 * What the Your swaps panel says of the swaps kept for needs the recipe no
 * longer has, by the need's name when kept: "Your swap for black beans
 * isn't in this recipe now." Empty for none.
 */
export function goneLine(gone: YourSwapsView['gone']) {
  if (gone.length === 0) return ''
  if (gone.length > 1)
    return `${gone.length} of your swaps aren’t in this recipe now.`
  return `Your swap for ${namesPhrase([gone[0].name])} isn’t in this recipe now.`
}

/**
 * The same as the panel's boxes are changed, naming each: "Not in this
 * recipe now: Ground turkey for black beans. Saving removes it." Empty for
 * none.
 */
export function goneOnSave(gone: YourSwapsView['gone']) {
  if (gone.length === 0) return ''
  const pairs = gone.map(
    ({ name, use }) => `${namesPhrase([use])} for ${namesPhrase([name])}`,
  )
  const them = gone.length === 1 ? 'it' : 'them'
  // The whole list as one name, so it starts with a capital as names do
  return `Not in this recipe now: ${namesAtStart([listOf(pairs)])}. Saving removes ${them}.`
}

/**
 * What the Your swaps panel says before it's opened: who sees the swaps,
 * and its button, by whether any are kept.
 */
export function swapsIntro({ household, needs, gone }: YourSwapsView) {
  const whose = household ? 'household' : 'own'
  const kept = gone.length > 0 || needs.some(need => need.use)
  return kept
    ? { intro: YOUR_SWAPS.some[whose], button: YOUR_SWAPS.change }
    : { intro: YOUR_SWAPS.none[whose], button: YOUR_SWAPS.add }
}

/**
 * Whether the person's pantry counts their swaps on a recipe, as the panel
 * says it once their library has loaded: only on recipes in it.
 */
export function pantrySentence(loaded: boolean, inLibrary: boolean) {
  if (!loaded) return
  return inLibrary ? YOUR_SWAPS.counted : YOUR_SWAPS.notCounted
}

// The link to a recipe's page
const pageLink = (recipe: Pick<RecipeDetail, 'id'>) =>
  `${SITE_URL}/recipes/${recipe.id}`

/** Where a recipe's page is, as its printout gives it: without "https://". */
export function printedAddressOf(recipe: Pick<RecipeDetail, 'id'>) {
  return pageLink(recipe).replace(/^https?:\/\//, '')
}

// An email saying which recipe, for anyone who thinks a public one shouldn't
// be up, such as for a photo that isn't its author's to share
export function reportLink(recipe: RecipeDetail) {
  const subject = `Report a recipe: ${recipe.title}`
  const body = `${pageLink(recipe)}\n\nWhat’s wrong with it:\n`
  return `mailto:${PRIVACY_CONTACT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

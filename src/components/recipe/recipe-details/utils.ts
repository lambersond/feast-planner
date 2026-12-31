import { SWAP_IDEAS, YOUR_SWAPS } from './constants'
import { PRIVACY_CONTACT, SITE_URL, SWAP_IDEA_LIMITS } from '@/constants'
import { methodInTitle, methodsOf } from '@/utils/cooking-methods'
import { formatAmount } from '@/utils/format-amount'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { listOf } from '@/utils/list-of'
import { namesAtStart, namesPhrase } from '@/utils/pantry-messages'
import type {
  FactsRecipe,
  IdeaLine,
  KeepState,
  LinesSwaps,
  RecipeMethodChoice,
  SwapValues,
} from './types'
import type {
  RecipeDetail,
  SwapIdea,
  SwapToSave,
  YourSwapsView,
} from '@/schemas/types'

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

// Swaps kept for needs the recipe no longer has, each by the need's name
// when kept, as "Ground turkey for black beans and margarine for butter".
// The whole list as one name, so it starts with a capital as names do
function gonePairs(gone: YourSwapsView['gone']) {
  const pairs = gone.map(
    ({ name, use }) => `${namesPhrase([use])} for ${namesPhrase([name])}`,
  )
  return namesAtStart([listOf(pairs)])
}

/**
 * The same as the panel's boxes are changed, naming each: "Not in this
 * recipe now: Ground turkey for black beans. Saving removes it." Empty for
 * none.
 */
export function goneOnSave(gone: YourSwapsView['gone']) {
  if (gone.length === 0) return ''
  const them = gone.length === 1 ? 'it' : 'them'
  return `Not in this recipe now: ${gonePairs(gone)}. Saving removes ${them}.`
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

/**
 * A recipe's first lines, those swap ideas can be asked about, each as the
 * page shows it, amount and name, as "1 lb ground beef", and its name.
 */
export const ideaLines = (
  ingredients: RecipeDetail['ingredients'],
): IdeaLine[] =>
  ingredients.slice(0, SWAP_IDEA_LIMITS.lines).map(({ quantity, name }) => ({
    label: `${formatAmount(quantity)} ${name}`.trim(),
    name,
  }))

/**
 * The names of the lines swap ideas are asked about, as the page has them:
 * the one chosen, or each of the first for the whole recipe.
 */
export const namesAsked = (lines: IdeaLine[], line?: number) =>
  lines
    .filter((_, place) => line === undefined || place === line)
    .map(({ name }) => name)

/**
 * What a recipe's swap ideas are about: its title, and its first lines'
 * amounts and names, as AI is sent them, with their sections and swaps, as
 * its ideas are checked against them, since a section such as "For
 * serving" makes its lines optional. The panel starts again, without the
 * answers it had, once an edit changes them, but not for a line past those
 * sent.
 */
export const ideasAbout = ({
  title,
  ingredients,
}: Pick<RecipeDetail, 'title' | 'ingredients'>) =>
  JSON.stringify([
    title,
    ingredients
      .slice(0, SWAP_IDEA_LIMITS.lines)
      .map(({ quantity, name, section, swaps }) => [
        quantity,
        name,
        section,
        swaps,
      ]),
  ])

/**
 * The kitchen's swaps for a recipe once an idea is kept: what's kept for
 * each thing it needs, with the idea in place of the one for the need it's
 * kept for, as they're sent to be kept. Swaps for needs the recipe no
 * longer has aren't needs, so they're left out, and keeping drops them.
 */
export function withKept(
  needs: YourSwapsView['needs'],
  insteadOf: string,
  use: string,
): SwapToSave[] {
  return needs.flatMap(need => {
    const kept = need.match === insteadOf ? use : need.use
    return kept ? [{ insteadOf: need.match, use: kept }] : []
  })
}

/**
 * Each thing a recipe needs with the swap these keep for it, if any, as
 * the page shows them once they're kept.
 */
export function asKept(
  needs: YourSwapsView['needs'],
  swaps: SwapToSave[],
): YourSwapsView['needs'] {
  const uses = new Map(swaps.map(({ insteadOf, use }) => [insteadOf, use]))
  return needs.map(({ match, name }) => {
    const use = uses.get(match)
    return use ? { match, name, use } : { match, name }
  })
}

// The thing the recipe needs that an idea can be kept for, or that the
// pantry counts a lighter version as, if the page has it
const needOf = (
  { insteadOf, countsAs }: SwapIdea,
  needs: YourSwapsView['needs'],
) => needs.find(({ match }) => match === (insteadOf ?? countsAs))

/**
 * What a swap idea is to the person's kitchen, by what it keeps for each
 * thing the recipe needs: a lighter version of the line's own food, one
 * on a line without a need of these, one to keep with nothing kept for its
 * need, the one kept already, ignoring case, or another to keep instead.
 */
export function keepState(
  idea: SwapIdea,
  needs: YourSwapsView['needs'],
): KeepState {
  if (idea.countsAs) return 'counts'
  const need = needOf(idea, needs)
  if (!need) return 'none'
  if (!need.use) return 'keep'
  const same =
    need.use.toLocaleLowerCase('en') === idea.use.toLocaleLowerCase('en')
  return same ? 'kept' : 'instead'
}

/**
 * What Keep is named for a screen reader: "Keep ground turkey as your swap
 * for ground beef", or, when another swap is kept for it, "Keep instead:
 * ground turkey as…", starting with the words it shows.
 */
export function keepLabel(
  { use }: SwapIdea,
  lineName: string | undefined,
  instead: boolean,
) {
  const keep = instead ? `${SWAP_IDEAS.keepInstead}:` : SWAP_IDEAS.keep
  const line = lineName ? ` for ${namesPhrase([lineName])}` : ''
  return `${keep} ${namesPhrase([use])} as your swap${line}`
}

/**
 * What's said of a swap idea, by what it is to the person's kitchen: for a
 * lighter version of the line's own food, in place of Keep, that the
 * pantry counts it as the need already, by the need's name, as "Your
 * pantry counts it as chicken broth already."; beside Keep instead, the
 * swap kept for its need, as "Your swap now: Light sour cream". Nothing
 * otherwise.
 */
export function keepNote(
  idea: SwapIdea,
  state: KeepState,
  needs: YourSwapsView['needs'],
) {
  const need = needOf(idea, needs)
  if (state === 'counts') {
    const name = need?.name ?? idea.countsAs ?? ''
    return `Your pantry counts it as ${namesPhrase([name])} already.`
  }
  return state === 'instead' && need?.use ? `Your swap now: ${need.use}` : ''
}

/**
 * What's said once above a list of swap ideas: that they can't be kept,
 * when one is on a line without one need, and, when one can be kept, which
 * kept swaps keeping it removes, as they're for needs the recipe no longer
 * has.
 */
export function ideaNotes(states: KeepState[], gone: YourSwapsView['gone']) {
  const notes: string[] = []
  if (states.includes('none')) notes.push(SWAP_IDEAS.cantKeep)
  const canKeep = states.includes('keep') || states.includes('instead')
  if (canKeep && gone.length > 0) {
    notes.push(
      `Keeping one also removes your swaps that aren’t in this recipe now: ${gonePairs(gone)}.`,
    )
  }
  return notes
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

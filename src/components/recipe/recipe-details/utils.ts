import { PRIVACY_CONTACT, SITE_URL } from '@/constants'
import { methodInTitle, methodsOf } from '@/utils/cooking-methods'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { FactsRecipe, RecipeMethodChoice } from './types'
import type { RecipeDetail } from '@/schemas/types'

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

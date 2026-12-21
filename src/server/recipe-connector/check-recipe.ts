import {
  NO_INGREDIENTS,
  NO_SERVINGS,
  NO_STEPS,
  NO_TITLE,
  noAmountsLine,
  unnamedLine,
} from './messages'
import { hasAmount } from '@/utils/ingredient-amount'
import type { Problem } from './types'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

// The text trimmed, or undefined when nothing's left
function tidy(text: string | undefined) {
  const trimmed = text?.trim()
  if (trimmed) return trimmed
}

const isBlank = (text: string | undefined) => !text?.trim()

/**
 * The recipe with its text trimmed, empty text left out, and the ingredient
 * rows and steps with nothing in them dropped.
 */
export function tidyRecipe(recipe: AssistantRecipe): AssistantRecipe {
  return {
    ...recipe,
    title: tidy(recipe.title),
    description: tidy(recipe.description),
    labels: recipe.labels?.map(label => label.trim()).filter(Boolean),
    ingredients: recipe.ingredients
      ?.map(({ amount, name, section }) => ({
        amount: tidy(amount),
        name: tidy(name),
        section: tidy(section),
      }))
      .filter(({ amount, name }) => amount || name),
    steps: recipe.steps
      ?.map(({ text, section }) => ({
        text: tidy(text),
        section: tidy(section),
      }))
      .filter(({ text }) => text),
  }
}

/**
 * Everything a recipe still needs before Feast Planner takes it, in the
 * order the assistant should ask: a title, servings, ingredients each with
 * a name and an amount, and steps. An amount follows the review's own rule,
 * so "Salt, to taste" needs none of its own.
 */
export function problemsOf(recipe: AssistantRecipe): Problem[] {
  const rows = recipe.ingredients ?? []
  const named = rows.flatMap(({ amount, name }) =>
    name?.trim() ? [{ quantity: amount ?? '', name }] : [],
  )
  const unnamed = rows.filter(
    ({ amount, name }) => !isBlank(amount) && isBlank(name),
  ).length
  const noAmount = named
    .filter(ingredient => !hasAmount(ingredient))
    .map(({ name }) => name)

  const problems: Problem[] = []
  if (isBlank(recipe.title)) problems.push({ code: 'no-title', line: NO_TITLE })
  if (!recipe.servings || recipe.servings < 1) {
    problems.push({ code: 'no-servings', line: NO_SERVINGS })
  }
  if (named.length === 0) {
    problems.push({ code: 'no-ingredients', line: NO_INGREDIENTS })
  }
  if (unnamed > 0) {
    problems.push({ code: 'unnamed-ingredients', line: unnamedLine(unnamed) })
  }
  if (noAmount.length > 0) {
    problems.push({ code: 'no-amounts', line: noAmountsLine(noAmount) })
  }
  if (!recipe.steps?.some(({ text }) => !isBlank(text))) {
    problems.push({ code: 'no-steps', line: NO_STEPS })
  }
  return problems
}

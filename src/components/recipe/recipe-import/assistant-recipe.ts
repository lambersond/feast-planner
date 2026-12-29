import { toImported } from './paste-reader/messages'
import { readRecipeParts } from './paste-reader/read-pasted-recipe'
import type { ImportedRecipe } from './types'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

/**
 * A recipe someone's AI assistant sent in a link, as the review opens it:
 * read as a recipe pasted from an assistant is, so it's labelled "ai
 * drafted" first, has no source link, site or picture, isn't public, and
 * needs an amount for each ingredient to be saved. Undefined when it has no
 * ingredients or no steps, which only a crafted link can hold.
 */
export function importedFromAssistant(
  recipe: AssistantRecipe,
): ImportedRecipe | undefined {
  const reading = readRecipeParts({
    title: recipe.title ?? '',
    description: recipe.description ?? '',
    notes: [],
    servings: recipe.servings,
    prepTime: recipe.prepMinutes,
    cookTime: recipe.cookMinutes,
    totalTime: recipe.totalMinutes,
    labels: recipe.labels ?? [],
    // Each row as it was sent, with its section, which steps keep too
    ingredients: (recipe.ingredients ?? []).map(
      ({ amount, name, section }) => ({
        quantity: amount ?? '',
        name: name ?? '',
        section,
      }),
    ),
    steps: (recipe.steps ?? []).map(({ text, section }) => ({
      text: text ?? '',
      section,
    })),
    stillMissing: [],
    warnings: [],
    long: false,
  })
  return reading.kind === 'recipe'
    ? toImported(reading, 'assistant')
    : undefined
}

import { z } from 'zod'
import { RECIPE_LIMITS as LIMITS, PAGE_LIMITS } from '@/constants'

function isHttpUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

const httpUrl = z
  .string()
  .trim()
  .max(LIMITS.url)
  .refine(
    value => !value || isHttpUrl(value),
    'Enter a link that starts with http:// or https://',
  )

// 0 means "not set", matching the database defaults
const minutes = z
  .number({ error: 'Enter a number of minutes' })
  .int('Use whole minutes')
  .min(0, 'Minutes cannot be negative')
  .max(LIMITS.minutes, 'That is longer than a week')

const section = z.string().trim().max(LIMITS.section).nullish()

export const ingredientSchema = z.object({
  quantity: z.string().trim().max(LIMITS.quantity),
  name: z
    .string()
    .trim()
    .min(1, 'Enter the ingredient')
    .max(LIMITS.ingredientName),
  section,
})

export const stepSchema = z.object({
  text: z.string().trim().min(1, 'Enter the step').max(LIMITS.step),
  section,
})

export const recipeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .max(LIMITS.title, `Keep the title under ${LIMITS.title} characters`),
  description: z.string().trim().max(LIMITS.description),
  sourceUrl: httpUrl,
  sourceName: z.string().trim().max(LIMITS.sourceName),
  imageUrl: httpUrl,
  prepTime: minutes,
  cookTime: minutes,
  totalTime: minutes,
  calories: z
    .number({ error: 'Enter a number of calories' })
    .int('Use a whole number')
    .min(0, 'Calories cannot be negative')
    .max(
      LIMITS.calories,
      `Use up to ${LIMITS.calories.toLocaleString('en-US')} calories a serving`,
    )
    .default(0),
  servings: z
    .number({ error: 'Enter a number of servings' })
    .int('Use a whole number')
    .min(0)
    .max(LIMITS.servings),
  tags: z
    .array(z.string().trim().toLowerCase().min(1).max(LIMITS.tag))
    .max(LIMITS.tags, `Use up to ${LIMITS.tags} tags`)
    .transform(tags => [...new Set(tags)]),
  ingredients: z.array(ingredientSchema).max(LIMITS.ingredients),
  steps: z.array(stepSchema).max(LIMITS.steps),
  public: z.boolean(),
})

/** What the form edits and the API accepts. */
export type RecipeInput = z.input<typeof recipeSchema>
/** The validated, normalized recipe that gets saved. */
export type RecipeData = z.output<typeof recipeSchema>

export const importRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Paste a link to a recipe')
    .max(LIMITS.url, 'That link is too long'),
})

const TOO_BIG = 'That page is too big to import.'

/**
 * A recipe page someone's browser sent, for sites that turn the server away:
 * its address, the parts of its markup the importer reads, and its text.
 */
export const pageImportSchema = z.object({
  url: z
    .string()
    .trim()
    .max(LIMITS.url, 'That page’s address is too long to import.')
    .refine(isHttpUrl, 'Only web pages can be imported.'),
  html: z.string().max(PAGE_LIMITS.html, TOO_BIG),
  text: z.string().max(PAGE_LIMITS.text, TOO_BIG).optional(),
})

/** A saved recipe, as the API returns it. */
export type RecipeDetail = RecipeInput & { id: number; authorId: number }

/** The fields recipe lists and cards need. */
export type RecipeSummary = Pick<
  RecipeDetail,
  | 'id'
  | 'authorId'
  | 'title'
  | 'sourceUrl'
  | 'sourceName'
  | 'imageUrl'
  | 'public'
  | 'tags'
  | 'prepTime'
  | 'cookTime'
  | 'totalTime'
  | 'calories'
>

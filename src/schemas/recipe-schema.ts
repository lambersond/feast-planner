import { z } from 'zod'
import { RECIPE_LIMITS as LIMITS, PAGE_LIMITS, PHOTO_LIMITS } from '@/constants'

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

const NO_INGREDIENT = 'Enter the ingredient'

export const ingredientSchema = z.object({
  quantity: z.string().trim().max(LIMITS.quantity),
  name: z.string().trim().min(1, NO_INGREDIENT).max(LIMITS.ingredientName),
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

type Ingredient = RecipeInput['ingredients'][number]
type Step = RecipeInput['steps'][number]

/** An ingredient row with neither an amount nor an ingredient. */
export function isEmptyIngredient({ quantity, name }: Ingredient) {
  return !quantity.trim() && !name.trim()
}

/** A step row with nothing in it. */
export function isEmptyStep({ text }: Step) {
  return !text.trim()
}

/**
 * What the recipe form saves: what the API accepts, except that rows left
 * completely empty, like the ones a new recipe starts with, are dropped
 * rather than refused. Rows are checked where they are first, so a
 * half-filled row's error stays on that row.
 */
export const recipeFormSchema = recipeSchema.extend({
  ingredients: z
    .array(
      ingredientSchema
        .extend({ name: z.string().trim().max(LIMITS.ingredientName) })
        .refine(row => row.name || !row.quantity, {
          path: ['name'],
          message: NO_INGREDIENT,
        }),
    )
    .transform(rows => rows.filter(row => !isEmptyIngredient(row)))
    .pipe(recipeSchema.shape.ingredients),
  steps: z
    .array(stepSchema.extend({ text: z.string().trim().max(LIMITS.step) }))
    .transform(steps => steps.filter(step => !isEmptyStep(step)))
    .pipe(recipeSchema.shape.steps),
})

export const importRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Paste a link to a recipe')
    .max(LIMITS.url, 'That link is too long'),
})

/** The address POST /api/recipe/photo gave a photo, to put on a recipe. */
export const recipePhotoRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Add a photo first')
    .max(LIMITS.url, 'That photo’s address is too long'),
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

// How long base64 makes data of a size
const inBase64 = (bytes: number) => Math.ceil(bytes / 3) * 4

/** How long a photo's data can be in base64, one and all together. */
export const PHOTO_DATA_LIMITS = {
  photo: inBase64(PHOTO_LIMITS.bytes),
  total: inBase64(PHOTO_LIMITS.total),
} as const

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

// How each kind of photo starts, in base64, so other files are turned away
const PHOTO_STARTS = {
  'image/jpeg': '/9j/',
  'image/png': 'iVBORw0KGgo',
  'image/webp': 'UklGR',
} as const

const NOT_A_PHOTO = 'Only JPEG, PNG and WebP photos can be read.'
const PHOTOS_TOO_BIG = 'Those photos are too big to read. Try fewer at a time.'

const photoSchema = z
  .object({
    type: z.enum(['image/jpeg', 'image/png', 'image/webp'], {
      error: NOT_A_PHOTO,
    }),
    data: z
      .string()
      .max(PHOTO_DATA_LIMITS.photo, 'That photo is too big to read.')
      .regex(BASE64, NOT_A_PHOTO),
  })
  .refine(photo => photo.data.startsWith(PHOTO_STARTS[photo.type]), NOT_A_PHOTO)

/** A photo of a recipe to read, as JPEG, PNG or WebP in base64. */
export type RecipePhoto = z.infer<typeof photoSchema>

/** Photos of a recipe to read, such as a cookbook's pages, in order. */
export const photoImportSchema = z.object(
  {
    photos: z
      .array(photoSchema, { error: 'Add a photo of the recipe.' })
      .min(1, 'Add a photo of the recipe.')
      .max(PHOTO_LIMITS.count, `Use up to ${PHOTO_LIMITS.count} photos.`)
      .refine(
        photos =>
          photos.reduce((total, photo) => total + photo.data.length, 0) <=
          PHOTO_DATA_LIMITS.total,
        PHOTOS_TOO_BIG,
      ),
  },
  { error: 'Add a photo of the recipe.' },
)

/** A saved recipe, as the API returns it. */
export type RecipeDetail = RecipeInput & {
  id: number
  authorId: number
  /**
   * Whose it is, when it's another household member's: the first name of the
   * member who made it, or saved it when its maker isn't one. Absent or ''
   * for the person's own.
   */
  addedBy?: string
}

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
  | 'addedBy'
>

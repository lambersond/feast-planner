import { z } from 'zod'
import {
  RECIPE_LIMITS as LIMITS,
  MAX_ID,
  MAX_LABELS_CHANGED,
  MAX_RECIPES_LABELED,
  PAGE_LIMITS,
  PHOTO_LIMITS,
} from '@/constants'
import { hasAmount } from '@/utils/ingredient-amount'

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

// A tag as recipes keep it: trimmed and in lower case. `error` is what's said
// of one that isn't a tag, when not zod's own words
const tagSchema = (error?: string) =>
  z.string({ error }).trim().toLowerCase().min(1).max(LIMITS.tag)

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
    .array(tagSchema())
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

// While the form's open, the section a row's in is told apart from others by
// its key, whatever their names, so a heading stays while its name's typed
// or emptied. Rows in a row with the same key are one section, under one
// heading. Nothing keeps the key once the recipe's saved.
const sectionKey = z.string().optional()

type FormRow = { section?: string | null; sectionKey?: string }

/**
 * Refuses a section without a name, on its heading, the name of the first
 * of its rows, unless nothing's in its rows, which are then dropped.
 */
function namedSections<R extends FormRow>(isEmpty: (row: R) => boolean) {
  return (rows: R[], context: z.RefinementCtx) => {
    for (const [index, row] of rows.entries()) {
      const key = row.sectionKey
      const startsSection = key && key !== rows[index - 1]?.sectionKey
      if (!startsSection || row.section) continue
      const end = rows.findIndex(
        (next, at) => at > index && next.sectionKey !== key,
      )
      const section = rows.slice(index, end === -1 ? undefined : end)
      if (section.every(sectionRow => isEmpty(sectionRow))) continue
      context.addIssue({
        code: 'custom',
        path: [index, 'section'],
        message: 'Name this section, or remove it.',
      })
    }
  }
}

// What a row needs when each ingredient needs an amount, as when the
// person's AI assistant wrote the recipe: what's said under the row
const NO_AMOUNT = 'Add an amount, like “1 tsp”, “a pinch” or “to taste”.'

/**
 * The form's ingredient rows. Each row is checked where it is, so its error
 * stays on it, and rows left completely empty are then dropped. With
 * `requireAmounts`, a row with an ingredient but no amount is refused on
 * its amount, though "Salt, to taste" and the like say how much in their
 * name.
 */
function ingredientRows(requireAmounts: boolean) {
  const row = ingredientSchema
    .extend({
      name: z.string().trim().max(LIMITS.ingredientName),
      sectionKey,
    })
    .refine(row => row.name || !row.quantity, {
      path: ['name'],
      message: NO_INGREDIENT,
    })
    .refine(
      row =>
        !requireAmounts ||
        isEmptyIngredient(row) ||
        !row.name ||
        hasAmount(row),
      { path: ['quantity'], message: NO_AMOUNT },
    )
  return z
    .array(row)
    .superRefine(namedSections(isEmptyIngredient))
    .transform(rows => rows.filter(row => !isEmptyIngredient(row)))
    .pipe(recipeSchema.shape.ingredients)
}

const stepRows = z
  .array(
    stepSchema.extend({
      text: z.string().trim().max(LIMITS.step),
      sectionKey,
    }),
  )
  .superRefine(namedSections(isEmptyStep))
  .transform(steps => steps.filter(step => !isEmptyStep(step)))
  .pipe(recipeSchema.shape.steps)

/**
 * What the recipe form saves: what the API accepts, except that rows left
 * completely empty, like the ones a new recipe starts with, are dropped
 * rather than refused. Rows are checked where they are first, so a
 * half-filled row's error stays on that row, as a heading left without a
 * name has its error on it.
 */
export const recipeFormSchema = recipeSchema.extend({
  ingredients: ingredientRows(false),
  steps: stepRows,
})

/**
 * What the recipe form saves when each ingredient needs an amount, as a
 * recipe written with the person's AI assistant does before it's first
 * saved. The API itself still takes rows without one.
 */
export const measuredRecipeFormSchema = recipeSchema.extend({
  ingredients: ingredientRows(true),
  steps: stepRows,
})

/** What the recipe form edits: a recipe, its rows keyed by section. */
export type RecipeFormInput = z.input<typeof recipeFormSchema>

const NO_LABELS = 'Pick the labels to change'
const NOT_A_LABEL = `A label is 1 to ${LIMITS.tag} characters`

/**
 * Labels to change on every recipe someone can edit: those to change
 * (`from`), each once, and the label to change them to (`to`), or none to
 * take them off. Changing a label to itself would do nothing, so isn't asked.
 */
export const relabelSchema = z
  .object(
    {
      from: z
        .array(tagSchema(NOT_A_LABEL), { error: NO_LABELS })
        .min(1, NO_LABELS)
        .max(
          MAX_LABELS_CHANGED,
          `Pick up to ${MAX_LABELS_CHANGED} labels at once`,
        )
        .transform(tags => [...new Set(tags)]),
      to: tagSchema(NOT_A_LABEL).optional(),
    },
    { error: NO_LABELS },
  )
  .refine(({ from, to }) => to === undefined || !from.includes(to), {
    path: ['to'],
    message: 'Change them to a label that isn’t one of them',
  })

/** Which labels to change on recipes, and to what, as validated. */
export type RelabelData = z.output<typeof relabelSchema>

const NO_RECIPES = 'Pick the recipes to add labels to'
const NO_LABELS_TO_ADD = 'Enter the labels to add'

/**
 * Labels to add to recipes: the recipes, by id, and the labels, each once,
 * in the order they're to be added, no more than a recipe can have.
 */
export const addLabelsSchema = z.object(
  {
    recipeIds: z
      .array(z.number().int().positive().max(MAX_ID), { error: NO_RECIPES })
      .min(1, NO_RECIPES)
      .max(
        MAX_RECIPES_LABELED,
        `Pick up to ${MAX_RECIPES_LABELED} recipes at once`,
      )
      .transform(ids => [...new Set(ids)]),
    add: z
      .array(tagSchema(NOT_A_LABEL), { error: NO_LABELS_TO_ADD })
      .min(1, NO_LABELS_TO_ADD)
      .max(LIMITS.tags, `Add up to ${LIMITS.tags} labels at once`)
      .transform(tags => [...new Set(tags)]),
  },
  { error: NO_LABELS_TO_ADD },
)

/** Which labels to add to which recipes, as validated. */
export type AddLabelsData = z.output<typeof addLabelsSchema>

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

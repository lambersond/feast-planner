import { PART_LABELS, PARTS } from './constants'
import { tabId } from '@/components/common/segmented-tabs'
import { listOf } from '@/utils/list-of'
import type { ErrorField } from './types'
import type { RecipePart, RecipeWarning } from '../utils/types'
import type { RecipeFormInput } from '@/schemas/recipe-schema'
import type { FieldErrors } from 'react-hook-form'

// The details' fields, in the order they show
const DETAIL_FIELDS = [
  'title',
  'description',
  'prepTime',
  'cookTime',
  'totalTime',
  'servings',
  'calories',
  'tags',
] as const

// A row's fields, in the order they show: its section's heading is above it
const INGREDIENT_FIELDS = ['section', 'quantity', 'name'] as const
const STEP_FIELDS = ['section', 'text'] as const

/**
 * The first row of a list with an error on one of `fields`, and the first
 * such field. Its rows come first among its keys, by their number; an error
 * on the whole list is on `root`, with none of the fields.
 */
function firstInRows<F extends string>(list: object, fields: readonly F[]) {
  for (const [index, row] of Object.entries(list)) {
    const field = fields.find(name => row?.[name])
    if (field) return { index: Number(index), field }
  }
}

/**
 * The first field with an error, as the form shows them: the details, then
 * each ingredient, then each step. An error on a whole list, with no field
 * of its own, gives only its part.
 */
export function firstErrorField(
  errors: FieldErrors<RecipeFormInput>,
): ErrorField | undefined {
  const detail = DETAIL_FIELDS.find(name => errors[name])
  if (detail) return { part: 'details', name: detail }
  if (errors.ingredients) {
    const at = firstInRows(errors.ingredients, INGREDIENT_FIELDS)
    return {
      part: 'ingredients',
      name: at && `ingredients.${at.index}.${at.field}`,
    }
  }
  if (errors.steps) {
    const at = firstInRows(errors.steps, STEP_FIELDS)
    return { part: 'steps', name: at && `steps.${at.index}.${at.field}` }
  }
}

// The lists are a part each; every other field is in the details
const partOfField = (name: string): RecipePart =>
  name === 'ingredients' || name === 'steps' ? name : 'details'

/** The parts with a field that has an error. */
export const partsWithErrors = (errors: FieldErrors<RecipeFormInput>) =>
  new Set(Object.keys(errors).map(name => partOfField(name)))

/**
 * The tabs that get a dot, in order: those with a note not opened yet, and
 * those with an error, opened or not.
 */
export const partsToCheck = (
  warnings: readonly RecipeWarning[],
  seen: ReadonlySet<RecipePart>,
  errorParts: ReadonlySet<RecipePart>,
) =>
  PARTS.filter(
    part =>
      errorParts.has(part) ||
      (!seen.has(part) && warnings.some(warning => warning.part === part)),
  )

/** What's said under the tabs with dots, such as "Check the Steps tab." */
export function checkLine(parts: readonly RecipePart[]) {
  const names = listOf(parts.map(part => PART_LABELS[part]))
  return `Check the ${names} ${parts.length === 1 ? 'tab' : 'tabs'}.`
}

/** The words of the notes about one part. */
export const warningsFor = (
  warnings: readonly RecipeWarning[],
  part: RecipePart,
) => warnings.filter(warning => warning.part === part).map(({ text }) => text)

/** The id of a tab's name, without its dot, which names its panel. */
export const partLabelId = (id: string, part: RecipePart) =>
  `${tabId(id, part)}-label`

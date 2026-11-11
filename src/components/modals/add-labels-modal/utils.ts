import { labelsPhrase, recipesPhrase } from '../utils'
import { RECIPE_LIMITS } from '@/constants'
import { addLabelsSchema } from '@/schemas/recipe-schema'
import type { AddLabelsCounts } from '@/schemas/types'

/**
 * The labels to add to the recipes, as the API takes them, or why they
 * can't be added, as it would say, such as there being none.
 */
export function checkAdding(recipeIds: number[], add: string[]) {
  const parsed = addLabelsSchema.safeParse({ recipeIds, add })
  return parsed.success
    ? { change: parsed.data }
    : { problem: parsed.error.issues[0].message }
}

// "it" for one, "them" for more
const itOrThem = (count: number) => (count === 1 ? 'it' : 'them')

/**
 * What adding labels does, such as "Add “quick” and “weeknight” to 5
 * recipes.", then notes on the recipes it leaves short or as they are:
 * those that have them already, would have too many labels to take them
 * all, have no room for any, or that the person can't edit.
 */
export function addSummary(
  add: string[],
  { changed, unchanged, full, noRoom, kept }: AddLabelsCounts,
) {
  const most = RECIPE_LIMITS.tags
  const partly = full - noRoom
  const lines = [
    changed > 0
      ? `Add ${labelsPhrase(add)} to ${recipesPhrase(changed)}.`
      : 'No recipes will change.',
    unchanged > 0 &&
      `${recipesPhrase(unchanged)} already ${unchanged === 1 ? 'has' : 'have'} ${itOrThem(add.length)}.`,
    partly > 0 &&
      `${recipesPhrase(partly)} would go over ${most} labels, so not all will be added to ${itOrThem(partly)}.`,
    noRoom > 0 &&
      `${recipesPhrase(noRoom)} ${noRoom === 1 ? 'has' : 'have'} ${most} labels, so nothing will be added to ${itOrThem(noRoom)}.`,
    kept > 0 &&
      `${recipesPhrase(kept)} ${kept === 1 ? 'is' : 'are'} left as ${kept === 1 ? 'it is' : 'they are'}, as you can’t edit ${itOrThem(kept)}.`,
  ]
  return lines.filter(line => typeof line === 'string')
}

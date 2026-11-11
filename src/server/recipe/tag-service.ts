import 'server-only'
import { asHouseholdEditor, householdOf } from './recipe-access'
import * as repository from './tag-repository'
import { addingTags, relabel } from '@/utils/tags'
import type { AddLabelsData, RelabelData } from '@/schemas/recipe-schema'
import type { AddLabelsCounts, RelabelCounts } from '@/schemas/types'

/**
 * What changing labels would do, changing nothing: how many recipes with
 * any of `from` the person can edit, which would change, and how many in
 * their library they can't, which would keep their labels. Each recipe with
 * any of them changes, as none is changed to itself.
 */
export async function previewRelabel(
  userId: number,
  { from }: RelabelData,
): Promise<RelabelCounts> {
  const people = await householdOf(userId)
  const ids = people.map(person => person.userId)
  const [changed, kept] = await Promise.all([
    repository.countTaggedBy(ids, from),
    repository.countOthersTagged(ids, from),
  ])
  return { changed, kept }
}

/**
 * Changes each of `from` to `to`, or takes them off without one, on every
 * recipe the person can edit: their own, and those anyone in their
 * household made. It's all done or none of it, and nobody who leaves the
 * household meanwhile has theirs changed. Recipes in their library that
 * they can't edit keep their labels, and are counted.
 */
export function relabelRecipes(
  userId: number,
  { from, to }: RelabelData,
): Promise<RelabelCounts> {
  return asHouseholdEditor(userId, async (db, makerIds) => {
    const recipes = await repository.findTaggedBy(db, makerIds, from)
    const changes = recipes.map(({ id, tags }) => ({
      id,
      tags: relabel(tags, from, to),
    }))
    await repository.setTags(db, changes)
    const kept = await repository.countOthersTagged(makerIds, from, db)
    return { changed: changes.length, kept }
  })
}

/**
 * What adding labels to some recipes would do, changing nothing: of those
 * the person can edit, their own and those anyone in their household made,
 * how many would get any of them, already have them all, or can't take
 * them all; and how many of the rest, which keep theirs.
 */
export async function previewAddLabels(
  userId: number,
  { recipeIds, add }: AddLabelsData,
): Promise<AddLabelsCounts> {
  const people = await householdOf(userId)
  const ids = people.map(person => person.userId)
  const recipes = await repository.findMadeBy(ids, recipeIds)
  const { counts } = addingTags(recipes, add)
  return { ...counts, kept: recipeIds.length - recipes.length }
}

/**
 * Adds labels to those of some recipes the person can edit, after the ones
 * each has, as many as fit, and says how many changed, already had them,
 * couldn't take them all, and were left as they are as the person can't
 * edit them, or they're gone. It's all done or none of it, in the
 * household's turn, so nobody who leaves it meanwhile has theirs changed.
 */
export function addLabels(
  userId: number,
  { recipeIds, add }: AddLabelsData,
): Promise<AddLabelsCounts> {
  return asHouseholdEditor(userId, async (db, makerIds) => {
    const recipes = await repository.lockMadeBy(db, makerIds, recipeIds)
    const { changes, counts } = addingTags(recipes, add)
    await repository.setTags(db, changes)
    return { ...counts, kept: recipeIds.length - recipes.length }
  })
}

import 'server-only'
import { asHouseholdEditor, householdOf } from './recipe-access'
import * as repository from './tag-repository'
import { relabel } from '@/utils/tags'
import type { RelabelData } from '@/schemas/recipe-schema'
import type { RelabelCounts } from '@/schemas/types'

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

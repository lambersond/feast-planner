import { RECIPE_LIMITS } from '@/constants'
import type { RecipeTags, TagsAdded } from './types'

/** A tag as recipes keep it: trimmed and in lower case. */
export function normalizeTag(tag: string) {
  return tag.trim().toLowerCase()
}

/**
 * Compares two tags as people read a list: any case alike, and numbers in
 * order, so "tag 2" comes before "tag 10".
 */
export const compareTags = (a: string, b: string) =>
  a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true })

/** The tags A to Z, as lists to choose from show them. */
export const tagsAToZ = (tags: string[]) => tags.toSorted(compareTags)

/**
 * A recipe's tags with each of `from` changed to `to`, normalized as tags
 * are, or taken off when there's no `to`. Each tag stays where it first was
 * and is there once, so a recipe that had `to` and one of `from`, or two of
 * `from`, has `to` once, where the first of them was. Tags with none of
 * `from` come back as they were.
 */
export function relabel(tags: string[], from: string[], to?: string) {
  const changing = new Set(from)
  if (!tags.some(tag => changing.has(tag))) return tags

  const label = to === undefined ? [] : [normalizeTag(to)]
  const changed = tags.flatMap(tag => (changing.has(tag) ? label : [tag]))
  return [...new Set(changed)]
}

/**
 * A recipe's tags with each of `added` after them, normalized as tags are,
 * in the order given, but those it has already or that are blank, each once,
 * as long as it has fewer than `limit`: those that don't fit are left off.
 * The tags it has all stay, and come back as they were when none is added.
 */
export function addTags(
  tags: string[],
  added: string[],
  limit: number = RECIPE_LIMITS.tags,
) {
  const next = [...tags]
  for (const tag of added.map(item => normalizeTag(item))) {
    if (next.length >= limit) break
    if (tag && !next.includes(tag)) next.push(tag)
  }
  return next.length === tags.length ? tags : next
}

/**
 * What adding tags (`added`, normalized as tags are, each once) to some
 * recipes does: the tags each that changes is to have, and how many get any
 * of them, already have them all, or can't take them all, as a recipe has
 * 20 at most, and of those, how many have no room for any.
 */
export function addingTags(recipes: RecipeTags[], added: string[]): TagsAdded {
  const changes: RecipeTags[] = []
  const counts = { changed: 0, unchanged: 0, full: 0, noRoom: 0 }
  for (const { id, tags } of recipes) {
    const missing = added.filter(tag => !tags.includes(tag)).length
    const next = addTags(tags, added)
    const taken = next.length - tags.length
    if (missing === 0) counts.unchanged++
    if (taken < missing) counts.full++
    if (taken > 0) {
      counts.changed++
      changes.push({ id, tags: next })
    } else if (missing > 0) {
      counts.noRoom++
    }
  }
  return { changes, counts }
}

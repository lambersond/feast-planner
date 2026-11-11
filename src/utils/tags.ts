import { RECIPE_LIMITS } from '@/constants'

/** A tag as recipes keep it: trimmed and in lower case. */
export function normalizeTag(tag: string) {
  return tag.trim().toLowerCase()
}

// As people read a list: any case alike, and numbers in order, so "tag 2"
// comes before "tag 10"
const byName = (a: string, b: string) =>
  a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true })

/** The tags A to Z, as lists to choose from show them. */
export const tagsAToZ = (tags: string[]) => tags.toSorted(byName)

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

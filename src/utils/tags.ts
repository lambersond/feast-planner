/** A tag as recipes keep it: trimmed and in lower case. */
export function normalizeTag(tag: string) {
  return tag.trim().toLowerCase()
}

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

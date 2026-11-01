const MAX_SUGGESTIONS = 8

export function normalizeTag(tag: string) {
  return tag.trim().toLowerCase()
}

/** The tags with each new one added once, trimmed and lowercased. */
export function addTags(tags: string[], added: string[]) {
  const next = [...tags]
  for (const tag of added.map(item => normalizeTag(item))) {
    if (tag && !next.includes(tag)) next.push(tag)
  }
  return next
}

/** The first few suggestions that match the query and aren't tags yet. */
export function matchingSuggestions(
  suggestions: string[],
  tags: string[],
  query: string,
) {
  return suggestions
    .filter(tag => !tags.includes(tag) && tag.includes(query))
    .slice(0, MAX_SUGGESTIONS)
}

// Arrowing past either end of the suggestions wraps around to the other
export function nextIndex(index: number, count: number) {
  return index + 1 < count ? index + 1 : 0
}

export function previousIndex(index: number, count: number) {
  return index > 0 ? index - 1 : count - 1
}

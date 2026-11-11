const MAX_SUGGESTIONS = 8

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

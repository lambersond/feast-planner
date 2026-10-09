export type SectionGroup<T> = { section?: string; items: T[] }

/**
 * Groups consecutive items that share a section, keeping their order, so a
 * list can show headings like "For the sauce" above its items.
 */
export function groupBySection<T extends { section?: string | null }>(
  items: T[],
): SectionGroup<T>[] {
  const groups: SectionGroup<T>[] = []

  for (const item of items) {
    const section = item.section || undefined
    const last = groups.at(-1)
    if (last && last.section === section) {
      last.items.push(item)
    } else {
      groups.push({ section, items: [item] })
    }
  }

  return groups
}

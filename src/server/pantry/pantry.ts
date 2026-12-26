import { listKey } from '@/server/shopping-list'
import { tidyItemName } from '@/utils/shopping-item-name'

/**
 * What adding these names does to a pantry that has these items. Names are
 * tidied, as the list tidies what's added to it, and matched by the key the
 * list gives each line, so "Whole milk" is the milk the pantry has. Gives
 * the names to add, once for each key, and the items the add named that the
 * pantry has already, once each. A name with no key, such as "Fresh", could
 * never leave anything off the list, so it isn't added.
 */
export function sortNew<T extends { name: string }>(
  names: string[],
  items: T[],
) {
  const had = new Map<string, T[]>()
  for (const item of items) {
    const key = listKey(item.name)
    had.set(key, [...(had.get(key) ?? []), item])
  }

  const seen = new Set<string>()
  const add: string[] = []
  const already: T[] = []
  for (const written of names) {
    const name = tidyItemName(written)
    const key = listKey(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const kept = had.get(key)
    if (kept) already.push(...kept)
    else add.push(name)
  }
  return { add, already }
}

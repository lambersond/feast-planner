import { formatAmount } from '@/utils/format-amount'
import { usesPhrase } from '@/utils/pantry-messages'
import { itemNameKey } from '@/utils/shopping-item-name'
import type { AtHomeRow, ListItem } from './types'
import type { PantryItem, PantryState } from '@/schemas/types'

// The pantry's things by key. A key of '' says nothing of what a thing is,
// so it matches nothing.
function byKey(items: PantryItem[]) {
  const kept = new Map<string, PantryItem[]>()
  for (const item of items) {
    if (item.key) kept.set(item.key, [...(kept.get(item.key) ?? []), item])
  }
  return kept
}

// Whether something typed offline names a row: as the row shows it, or as
// the pantry has it. Until it syncs, it has only its name in lower case to
// go by, not the key the server gives it.
const namedOffline = (
  row: AtHomeRow,
  kept: PantryItem[],
  typedOffline: Set<string>,
) =>
  [row.name, ...kept.map(item => item.name)].some(name =>
    typedOffline.has(itemNameKey(name)),
  )

// The meals that used the pantry's things of a row, when some did
function usesOf(kept: PantryItem[]) {
  const uses = kept.flatMap(({ usedIn = [] }) => usedIn)
  return uses.length > 0 ? { usedIn: uses } : {}
}

// What meals used first, as it's what to check, then A to Z
const flaggedFirst = (a: AtHomeRow, b: AtHomeRow) =>
  Number(b.usedIn !== undefined) - Number(a.usedIn !== undefined) ||
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

/**
 * What the lists need that the pantry has, so it's left off what's to buy:
 * a line is, when it came from a recipe, isn't checked off, its key is in
 * the pantry, and nobody typed the same thing onto either list, as typing
 * it says it's wanted. One row for each key, however many lines of the
 * lists it is, with the meals that used it since the pantry last had it
 * said. Those rows come first, then the rest, each A to Z. Without a
 * pantry, nothing is.
 */
export function atHomeRows(
  pantry: PantryState | undefined,
  items: ListItem[],
): AtHomeRow[] {
  if (!pantry) return []
  const kept = byKey(pantry.items)
  const typed = items.filter(item => item.custom)
  const typedKeys = new Set(typed.map(item => item.key))
  const typedOffline = new Set(
    typed.filter(item => item.adding).map(item => itemNameKey(item.name)),
  )

  const rows = new Map<string, AtHomeRow>()
  for (const item of items) {
    const matched = kept.get(item.key)
    if (item.custom || item.checked || !matched || typedKeys.has(item.key)) {
      continue
    }
    const row = rows.get(item.key) ?? {
      key: item.key,
      name: item.name,
      lines: [],
      pantryIds: matched.map(({ id }) => id),
      ...usesOf(matched),
    }
    row.lines.push(item)
    rows.set(item.key, row)
  }

  return [...rows.values()]
    .filter(row => !namedOffline(row, kept.get(row.key) ?? [], typedOffline))
    .toSorted(flaggedFirst)
}

// How much of it lines need, as amounts are shown on a recipe's page, and
// together as the server writes amounts that don't add up
const amountOf = (lines: ListItem[]) =>
  lines
    .map(line => formatAmount(line.amount))
    .filter(Boolean)
    .join(' + ')

/**
 * What a row shows of its lines: how much the household's list needs, or
 * the person's own out of a household; whether the person's own list needs
 * it beside the household's, and how much; and the recipes of both, each
 * once. With only the person's own line, beside the household's list, its
 * amount is the row's, marked as theirs.
 */
export function atHomeDetail({ lines }: AtHomeRow) {
  const shared = lines.filter(line => !line.own)
  const own = lines.filter(line => line.own)
  const alone = shared.length === 0
  return {
    amount: amountOf(alone ? own : shared),
    justYou: own.length > 0,
    ownAmount: alone ? '' : amountOf(own),
    recipes: [...new Set(lines.flatMap(line => line.recipes))].join(', '),
  }
}

/**
 * What a row says of the meals that used it since the pantry last had it
 * said, as "Used in Shakshuka on Tue"; nothing when none did.
 */
export const usedInNote = ({ usedIn }: AtHomeRow, today: string) =>
  usedIn ? `Used in ${usesPhrase(usedIn, today)}` : ''

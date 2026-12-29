import { formatAmount } from '@/utils/format-amount'
import { matchOf } from '@/utils/item-match'
import { byName, expiryState } from '@/utils/pantry-items'
import { expiryPhrase, usesPhrase } from '@/utils/pantry-messages'
import { itemNameKey } from '@/utils/shopping-item-name'
import type { AtHomeRow, ListItem } from './types'
import type { PantryItem, PantryState } from '@/schemas/types'

// The pantry's things by match. A match of '' says nothing of what a thing
// is, so it matches nothing.
function byMatch(items: PantryItem[]) {
  const kept = new Map<string, PantryItem[]>()
  for (const item of items) {
    const match = matchOf(item)
    if (match) kept.set(match, [...(kept.get(match) ?? []), item])
  }
  return kept
}

// Whether something typed offline names a row: as one of its lines names
// it, or as the pantry has it. Until it syncs, it has only its name in
// lower case to go by, not the key and match the server gives it.
const namedOffline = (
  row: AtHomeRow,
  kept: PantryItem[],
  typedOffline: Set<string>,
) =>
  [...row.lines, ...kept].some(({ name }) =>
    typedOffline.has(itemNameKey(name)),
  )

// The meals that used the pantry's things of a row, when some did: the
// latest first, each recipe once, as the server gives each thing's
function usesOf(kept: PantryItem[]) {
  const uses = kept
    .flatMap(({ usedIn = [] }) => usedIn)
    .toSorted((a, b) => b.day.localeCompare(a.day))
    .filter(
      (use, index, all) =>
        all.findIndex(({ title }) => title === use.title) === index,
    )
  return uses.length > 0 ? { usedIn: uses } : {}
}

// The earliest day the pantry's things of a row expire, when one has an
// expiry date
function expiryOf(kept: PantryItem[]) {
  const [earliest] = kept
    .flatMap(({ expiresOn }) => expiresOn ?? [])
    .toSorted((a, b) => a.localeCompare(b))
  return earliest ? { expiresOn: earliest } : {}
}

// Whether a row needs a look: meals used it, or it's near or past its
// expiry date
const needsALook = (row: AtHomeRow, today: string) =>
  row.usedIn !== undefined || expiryState(row.expiresOn, today) !== undefined

// What needs a look first, as it's what to check, then A to Z
const lookFirst = (today: string) => (a: AtHomeRow, b: AtHomeRow) =>
  Number(needsALook(b, today)) - Number(needsALook(a, today)) || byName(a, b)

/**
 * What the lists need that the pantry has, so it's left off what's to buy:
 * a line is, when it came from a recipe, isn't checked off, its match is in
 * the pantry, and nobody typed the same thing onto either list, as typing
 * it says it's wanted. One row for each match, however many lines of the
 * lists it is, so "Kosher salt" and "Salt" lines are one row with Salt in
 * the pantry, with the meals that used it since the pantry last had it
 * said, and the earliest day it expires. The rows that need a look come
 * first, those meals used or near or past their expiry date on `today`,
 * then the rest, each A to Z. Without a pantry, nothing is.
 */
export function atHomeRows(
  pantry: PantryState | undefined,
  items: ListItem[],
  today: string,
): AtHomeRow[] {
  if (!pantry) return []
  const kept = byMatch(pantry.items)
  const typed = items.filter(item => item.custom)
  const typedMatches = new Set(typed.map(item => matchOf(item)))
  const typedOffline = new Set(
    typed.filter(item => item.adding).map(item => itemNameKey(item.name)),
  )

  const rows = new Map<string, AtHomeRow>()
  for (const item of items) {
    const match = matchOf(item)
    const matched = kept.get(match)
    if (item.custom || item.checked || !matched || typedMatches.has(match)) {
      continue
    }
    const row = rows.get(match) ?? {
      key: match,
      name: item.name,
      lines: [],
      pantryIds: matched.map(({ id }) => id),
      ...usesOf(matched),
      ...expiryOf(matched),
    }
    row.lines.push(item)
    rows.set(match, row)
  }

  return [...rows.values()]
    .filter(row => !namedOffline(row, kept.get(row.key) ?? [], typedOffline))
    .toSorted(lookFirst(today))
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

/**
 * What a row says of its expiry date when it's near or past it, in the
 * pantry's words, as "Expires tomorrow"; nothing otherwise.
 */
export const expiryNote = ({ expiresOn }: AtHomeRow, today: string) =>
  expiresOn && expiryState(expiresOn, today)
    ? expiryPhrase(expiresOn, today)
    : ''

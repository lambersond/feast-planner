import { PANTRY_LIMITS } from '@/constants'
import type { ItemsChange } from './types'
import type { TickRow } from '@/components/common'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household, PantryItem, ReceiptItem } from '@/schemas/types'

// The note on a row of a receipt's review that AI wasn't sure of
const UNSURE = 'Not sure what this is. Tick it if it’s right.'

/**
 * Who else uses the pantry, "Shared with The Smiths.", when it's the
 * household's; nothing when it's the person's own.
 */
export const sharedWith = (
  scope: PlanScopeName,
  household: Pick<Household, 'displayName'> | undefined,
) =>
  scope === 'household' && household
    ? `Shared with ${household.displayName}.`
    : undefined

// From A to Z, as the API lists them
const byName = (a: PantryItem, b: PantryItem) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

/** Takes something out. */
export const without =
  (id: number): ItemsChange =>
  items =>
    items.filter(item => item.id !== id)

/** Puts something back in its place from A to Z, once. */
export const putBack =
  (item: PantryItem): ItemsChange =>
  items =>
    [...without(item.id)(items), item].toSorted(byName)

/**
 * What the Check these card asks about: what meals used since anyone last
 * said it was here, in the pantry's order. The API gives the meals only
 * when there are some.
 */
export const toCheck = (items: PantryItem[]) =>
  items.filter(({ usedIn }) => usedIn !== undefined)

/**
 * What the button that answers every row of Check these says: "Still have
 * all 3", or for one, "Still have it".
 */
export const stillHaveAllLabel = (count: number) =>
  count === 1 ? 'Still have it' : `Still have all ${count}`

/**
 * Marks something always here, as salt is, so meals no longer flag it, or
 * not.
 */
export const alwaysAs =
  (id: number, always: boolean): ItemsChange =>
  items =>
    items.map(item =>
      item.id === id
        ? { ...item, always, usedIn: always ? undefined : item.usedIn }
        : item,
    )

/**
 * What the review of a receipt says first: how many things were read off
 * it, and what to tick, as "Found 14 things. Tick what you’ll still have
 * after this week’s meals." When the receipt had more than one add takes,
 * which the review leaves off, it says to type the rest in.
 */
export function foundMessage(count: number, more: boolean) {
  const things = count === 1 ? '1 thing' : `${count} things`
  const said = [
    `Found ${things}. Tick what you’ll still have after this week’s meals.`,
  ]
  if (more) {
    said.push(
      `The receipt had more than ${PANTRY_LIMITS.perAdd}. Type the rest in.`,
    )
  }
  return said.join(' ')
}

/**
 * What the button that reads a receipt says: "Read receipt", or for a long
 * one in parts, "Read receipt from 2 photos".
 */
export const readReceiptLabel = (photos: number) =>
  photos > 1 ? `Read receipt from ${photos} photos` : 'Read receipt'

/**
 * The review's rows for what was read off a receipt, in the receipt's
 * order, with a note on the ones AI wasn't sure of.
 */
export const receiptRows = (items: ReceiptItem[]): TickRow[] =>
  items.map(({ name, unsure }, index) => ({
    id: String(index),
    label: name,
    note: unsure ? UNSURE : undefined,
  }))

import type { ItemsChange } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household, PantryItem } from '@/schemas/types'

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

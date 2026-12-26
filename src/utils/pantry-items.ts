import { addDays } from './meal-schedule'
import type { PantryItem } from '@/schemas/types'

// Changes to the pantry's things as a page shows them, the same on the
// pantry page and the shopping list

// What a thing was last seen as: its key on the day it was seen
const seenAs = ({ key, seenOn }: PantryItem) => `${seenOn} ${key}`

/**
 * The pantry as a change returned it, with the meals that used each thing
 * kept from `known`, as the page showed them, for a thing seen on the same
 * day: the same thing, or one Undo put back as it was. An add answers
 * without them, and without this every flag would go until the pantry next
 * loads. A thing seen since, as when it was added again, has none, until
 * the pantry loads again and says.
 */
export function keepUses(items: PantryItem[], known: PantryItem[]) {
  const uses = new Map(
    known.flatMap(item => (item.usedIn ? [[seenAs(item), item.usedIn]] : [])),
  )
  return items.map(item => {
    const usedIn = item.usedIn ?? uses.get(seenAs(item))
    return usedIn ? { ...item, usedIn } : item
  })
}

/**
 * The day kept as when something was last seen once someone says, on
 * `today`, that they still have it: the day after, so no meal had today
 * flags it, whether it was cooked before they said or after. An add is
 * kept as seen today instead, as a meal cooked the day something was put
 * away may have used it, which errs towards asking.
 */
export const stillHaveDay = (today: string) => addDays(today, 1)

/**
 * Marks things as someone said `today` they still have them, as the server
 * keeps them, so no meal had by then flags them.
 */
export const seenToday =
  (ids: number[], today: string) => (items: PantryItem[]) =>
    items.map(item =>
      ids.includes(item.id)
        ? { ...item, seenOn: stillHaveDay(today), usedIn: undefined }
        : item,
    )

/**
 * Puts things back as they were, where they're still there, as when a
 * change to them couldn't be saved.
 */
export const asTheyWere = (before: PantryItem[]) => (items: PantryItem[]) =>
  items.map(item => before.find(({ id }) => id === item.id) ?? item)

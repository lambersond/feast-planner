import { addDays, dayFrom } from './meal-schedule'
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
 * `today`, that they still have it: today, so a meal planned for today and
 * not marked cooked still flags it tomorrow, or the day after when a meal
 * marked cooked today, before they said, used it, so that meal stops
 * flagging it. One marked cooked after they said still flags it, unless an
 * earlier one had it kept from the day after. An add is kept as seen today,
 * as a meal cooked the day something was put away may have used it, which
 * errs towards asking.
 */
export const stillHaveDay = (today: string, usedToday: boolean) =>
  usedToday ? addDays(today, 1) : today

// Whether the page shows a meal had on `today` that used it
const usedOn = (today: string, { usedIn }: PantryItem) =>
  usedIn?.some(({ day }) => day === today) ?? false

/**
 * Marks things as someone said `today` they still have them, as the server
 * keeps them, from the meals the page shows, so none of those flags them.
 * Nothing moves to an earlier day than it has, as on the server, so a page
 * left open can't undo a later Still have.
 */
export const seenToday =
  (ids: number[], today: string) => (items: PantryItem[]) =>
    items.map(item => {
      if (!ids.includes(item.id)) return item
      const day = stillHaveDay(today, usedOn(today, item))
      // The day it was seen when that's later
      return { ...item, seenOn: dayFrom(item.seenOn, day), usedIn: undefined }
    })

/**
 * Puts things back as they were, where they're still there, as when a
 * change to them couldn't be saved.
 */
export const asTheyWere = (before: PantryItem[]) => (items: PantryItem[]) =>
  items.map(item => before.find(({ id }) => id === item.id) ?? item)

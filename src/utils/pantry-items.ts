import { addDays, dayFrom } from './meal-schedule'
import type { ExpiryState, PantryItemsChange } from './types'
import type { PantryItem } from '@/schemas/types'

// Changes to the pantry's things as a page shows them, the same on the
// pantry page and the shopping list

/** From A to Z by name, as the API lists the pantry's things. */
export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

// How many days before its expiry date something is soon to expire, so
// there's time to cook it
const SOON_DAYS = 3

/**
 * Whether something expiring on `expiresOn` is past it on `today`, or soon
 * to expire: from a few days before it, to the day itself. Nothing when it
 * has no expiry date, or it's further off.
 */
export function expiryState(
  expiresOn: string | undefined,
  today: string,
): ExpiryState | undefined {
  if (!expiresOn) return
  if (expiresOn < today) return 'past'
  if (expiresOn <= addDays(today, SOON_DAYS)) return 'soon'
}

/**
 * Which of some things in the pantry expires first, when any has an expiry
 * date: of the things one line pairs with, as Salt and Kosher salt, the
 * one whose date At home and suggestions go by, so they never disagree.
 */
export const firstToExpire = <T extends Pick<PantryItem, 'expiresOn'>>(
  items: T[],
) =>
  items
    .filter((item): item is T & { expiresOn: string } => !!item.expiresOn)
    .toSorted((a, b) => a.expiresOn.localeCompare(b.expiresOn))
    .at(0)

/**
 * The day something was stored, but never after `today`, as from someone a
 * time zone ahead: today, too, when the day isn't known.
 */
export const storedDay = (
  { storedOn }: Pick<PantryItem, 'storedOn'>,
  today: string,
) => (storedOn && storedOn < today ? storedOn : today)

/** Takes things out. */
export const outOfPantry =
  (ids: number[]): PantryItemsChange =>
  items =>
    items.filter(item => !ids.includes(item.id))

/** Puts things back, at the end, unless they're back already. */
export const backInPantry =
  (back: PantryItem[]): PantryItemsChange =>
  items => [
    ...items,
    ...back.filter(item => !items.some(other => other.id === item.id)),
  ]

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
 * The pantry as an add answered it, as Undo's, but for what the page took
 * out since, `takenOut`, as the answer may have been made before, and with
 * the meals that used what's `shown` kept (keepUses).
 */
export const afterAdd = (
  answer: PantryItem[],
  takenOut: Set<number>,
  shown: PantryItem[],
) => keepUses(outOfPantry([...takenOut])(answer), shown)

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
  (ids: number[], today: string): PantryItemsChange =>
  items =>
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
export const asTheyWere =
  (before: PantryItem[]): PantryItemsChange =>
  items =>
    items.map(item => before.find(({ id }) => id === item.id) ?? item)

import {
  listKey,
  matchKey,
  type MealIngredient,
  shoppingItems,
} from '@/server/shopping-list'
import { isPepperAlone, matchOf } from '@/utils/item-match'
import { addDays } from '@/utils/meal-schedule'
import { tidyItemName } from '@/utils/shopping-item-name'
import type { PlanMeal } from './types'
import type { PantryItem, PantryUse } from '@/schemas/types'

// How far back a meal can flag what it used: two weeks before today
const CHECK_DAYS = 14

// The meals given with each thing they flag, the latest first: enough to
// say which, as "Used in Shakshuka on Tue" does, without every meal of the
// two weeks for each of up to 300 things
const USES_KEPT = 3

/**
 * The key the pantry gives a name: the key the list gives a line of that
 * name, except that "Pepper" on its own is black pepper. Not on the list,
 * where "2 peppers, sliced" are bell peppers.
 */
export const pantryKey = (name: string) =>
  isPepperAlone(name) ? 'black pepper' : listKey(name)

/**
 * What the pantry pairs a name by, with the lists' lines and with what it
 * has, as At home pairs them: so "Kosher salt" is the salt it has.
 */
export const pantryMatch = (name: string) => matchKey(pantryKey(name))

/**
 * What adding these names does to a pantry that has these items. Names are
 * tidied, as the list tidies what's added to it, and paired by `pairBy`:
 * by default as At home pairs them with the list's lines, so "Whole milk"
 * is the milk the pantry has, and "Kosher salt" its salt. Gives the names
 * to add, once for each, and the items the add named that the pantry has
 * already, once each. A name with no key, such as "Fresh", could never
 * leave anything off the list, so it isn't added.
 */
export function sortNew<T extends { name: string }>(
  names: string[],
  items: T[],
  pairBy: (name: string) => string = pantryMatch,
) {
  const had = new Map<string, T[]>()
  for (const item of items) {
    const key = pairBy(item.name)
    had.set(key, [...(had.get(key) ?? []), item])
  }

  const seen = new Set<string>()
  const add: string[] = []
  const already: T[] = []
  for (const written of names) {
    const name = tidyItemName(written)
    const key = pairBy(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    const kept = had.get(key)
    if (kept) already.push(...kept)
    else add.push(name)
  }
  return { add, already }
}

/** The first day whose meals can flag what they used, when it's `today`. */
export const firstDayChecked = (today: string) => addDays(today, -CHECK_DAYS)

/**
 * The day a meal counts as had by `today`, if it does: the day it was
 * cooked, or the day it was planned for once that's passed, even if nobody
 * marked it cooked, as the meal picker counts meals had. So a meal planned
 * for today and not marked counts from tomorrow. Only days from `since` on.
 */
function dayHad(meal: PlanMeal, since: string, today: string) {
  const day = meal.cookedOn ?? meal.date
  const had = meal.cookedOn ? day <= today : day < today
  return had && day >= since ? day : undefined
}

// Each recipe once, at the latest day it was had, from uses the latest first
function latestOfEach(uses: PantryUse[]) {
  const kept: PantryUse[] = []
  for (const use of uses) {
    if (kept.length === USES_KEPT) break
    if (!kept.some(({ title }) => title === use.title)) kept.push(use)
  }
  return kept
}

/**
 * The meals had in the two weeks up to `today` that used something in the
 * pantry on or after the day it was last seen, by that thing's id: the
 * latest first, each recipe once. A meal uses what the shopping list would
 * buy for it, paired as At home pairs it, so "1 yellow onion, diced" uses
 * the onions and "1 tsp kosher salt" the salt.
 * One had on the day something was seen counts, as it may have been cooked
 * after, which errs towards asking. So a Still have keeps what a meal had
 * that day used as seen from the day after (usedToday), or that meal could
 * never stop flagging it. Things always here are never flagged.
 * Every day is the browser's, compared as a day, so the server's clock and
 * time zone never decide.
 */
export function usedSince(
  items: PantryItem[],
  meals: PlanMeal[],
  today: string,
): Map<number, PantryUse[]> {
  const since = firstDayChecked(today)
  const had = meals
    .flatMap(meal => {
      const day = dayHad(meal, since, today)
      return day ? [{ meal, day }] : []
    })
    .toSorted((a, b) => b.day.localeCompare(a.day))

  // The meals that used each match, as the list combines their ingredients
  const lines: MealIngredient[] = had.flatMap(({ meal }) =>
    meal.ingredients.map(ingredient => ({
      ...ingredient,
      recipe: meal.title,
      meal: meal.id,
    })),
  )
  const usedBy = new Map<string, Set<number>>()
  for (const line of shoppingItems(lines)) {
    const match = matchKey(line.key)
    usedBy.set(match, new Set([...(usedBy.get(match) ?? []), ...line.meals]))
  }

  const flagged = new Map<number, PantryUse[]>()
  for (const item of items) {
    const users = usedBy.get(matchOf(item))
    if (item.always || !users) continue
    const uses = latestOfEach(
      had
        .filter(({ meal, day }) => day >= item.seenOn && users.has(meal.id))
        .map(({ meal, day }) => ({ title: meal.title, day })),
    )
    if (uses.length > 0) flagged.set(item.id, uses)
  }
  return flagged
}

/**
 * The things, by id, that meals had on `today` used: meals marked cooked
 * today, as one planned for today and not marked counts from tomorrow.
 * Found by usedSince, so the two can't disagree. A Still have keeps these
 * as seen from tomorrow (stillHaveDay), so those meals stop flagging them,
 * and the rest as seen today, so today's meals not marked yet still flag
 * them tomorrow.
 */
export function usedToday(
  items: PantryItem[],
  meals: PlanMeal[],
  today: string,
): Set<number> {
  const seenToday = items.map(item => ({ ...item, seenOn: today }))
  return new Set(usedSince(seenToday, meals, today).keys())
}

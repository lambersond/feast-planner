import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import { planScopeFor } from '../household/plan-scope'
import { householdOf } from '../recipe/recipe-access'
import {
  firstDayChecked,
  pantryKey,
  pantryMatch,
  sortNew,
  usedSince,
  usedToday,
} from './pantry'
import * as repository from './pantry-repository'
import { recipeNeeds } from './recipe-needs'
import { findSwaps } from './swap-repository'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { listKey, matchKey } from '@/server/shopping-list'
import { byName, stillHaveDay } from '@/utils/pantry-items'
import type { NewPantryRows, PantryFailure, PlanMeal } from './types'
import type { PlanScope } from '../household/types'
import type {
  PantryAdded,
  PantryDates,
  PantryItem,
  PantryPutBack,
  PantryState,
  RecipeNeeds,
} from '@/schemas/types'

/** The refusal for an add that would leave more than the pantry keeps. */
function full(room: number): PantryFailure {
  const message =
    room > 0
      ? `Your pantry has room for ${room} more. Add fewer, or take some out.`
      : `Your pantry is full (${LIMITS.kept} things). Take some out to add more.`
  return { error: 'PANTRY_FULL', message, room }
}

// The key and match are made from the name on every read, as the list
// makes its own, so the two pair however the word lists change
function toPantryItem({
  id,
  name,
  seenOn,
  always,
  storedOn,
  expiresOn,
}: repository.PantryRow): PantryItem {
  const key = pantryKey(name)
  return {
    id,
    name,
    key,
    match: matchKey(key),
    seenOn: fromStoredDate(seenOn),
    always,
    storedOn: fromStoredDate(storedOn),
    ...(expiresOn && { expiresOn: fromStoredDate(expiresOn) }),
  }
}

// From A to Z, as the pantry page lists it
const toState = (
  scope: PlanScope,
  rows: repository.PantryRow[],
): PantryState => ({
  items: rows.map(row => toPantryItem(row)).toSorted(byName),
  scope: scope.name,
})

// A meal as findMealsHad reads it, with its days as calendar days
const toPlanMeal = ({
  id,
  date,
  cookedOn,
  recipe,
}: repository.MealHadRow): PlanMeal => ({
  id,
  title: recipe.title,
  date: fromStoredDate(date),
  ...(cookedOn && { cookedOn: fromStoredDate(cookedOn) }),
  ingredients: recipe.ingredients,
})

/**
 * The pantry, from A to Z, each thing with its key and the match it pairs
 * with the list's lines by. A thing that meals had since it was last seen
 * used comes with those meals, so someone can say whether it's still here.
 * `today` is the browser's, as only it knows the person's time zone: meals
 * are read on the pantry's plan, and in a household on the person's own
 * too, from two weeks before it, but only when something could be flagged:
 * not for an empty pantry, or one where everything is always here.
 */
export async function getPantry(
  scope: PlanScope,
  today: string,
): Promise<PantryState> {
  const rows = await repository.findItems(scope)
  const state = toState(scope, rows)
  if (rows.every(row => row.always)) return state

  const meals = await repository.findMealsHad(
    scope,
    toStoredDate(firstDayChecked(today)),
    toStoredDate(today),
  )
  const used = usedSince(
    state.items,
    meals.map(meal => toPlanMeal(meal)),
    today,
  )
  return {
    ...state,
    items: state.items.map(item => {
      const usedIn = used.get(item.id)
      return usedIn ? { ...item, usedIn } : item
    }),
  }
}

// What new things are kept with: seen and stored on `day`, with no expiry
// date, or with what Undo puts back
const newRows = (day: Date, putBack: PantryPutBack): NewPantryRows => ({
  seenOn: day,
  storedOn: putBack.storedOn ? toStoredDate(putBack.storedOn) : day,
  expiresOn: putBack.expiresOn ? toStoredDate(putBack.expiresOn) : undefined,
  always: putBack.always ?? false,
})

/**
 * Adds things to the pantry, as the person named them, seen and stored on
 * the day `seenOn`: today for the browser, as only it knows the time zone.
 * Each is tidied, and added once, with no expiry date. Undo sends
 * `putBack` to put back something it takes back as it was: always here or
 * not, with its own dates. One the pantry has already, paired as At home
 * pairs it, or by the list's key on Undo, is marked seen that day instead,
 * and keeps its own `always` and dates, unless its expiry date had passed:
 * then it starts again, stored that day with no expiry date, except on
 * Undo. Adds nothing when the new ones would leave more in the pantry than
 * it keeps, and says how many more it has room for.
 */
export function addItems(
  scope: PlanScope,
  names: string[],
  seenOn: string,
  putBack: PantryPutBack = {},
): Promise<PantryAdded | PantryFailure> {
  return repository.changePantry(scope, async db => {
    const items = await repository.findItems(scope, db)
    // Undo puts back the very thing it took out, so it pairs by the list's
    // key, as an add did before matches came: with Salt in the pantry,
    // undoing taking out Kosher salt puts it back, rather than marking the
    // salt seen, and with Black pepper, Pepper
    const { add, already } = sortNew(
      names,
      items,
      putBack.storedOn ? listKey : pantryMatch,
    )
    const room = Math.max(0, LIMITS.kept - items.length)
    if (add.length > room) return full(room)

    const day = toStoredDate(seenOn)
    if (already.length > 0) {
      const ids = already.map(item => item.id)
      await repository.markSeen(scope, ids, day, db)
      // Undo always sends the day it was stored, so it only puts back
      if (!putBack.storedOn) {
        await repository.restartExpired(scope, ids, day, db)
      }
    }
    if (add.length > 0) {
      await repository.addItems(scope, add, newRows(day, putBack), db)
    }

    const saved = await repository.findItems(scope, db)
    return {
      ...toState(scope, saved),
      added: add,
      already: already.map(item => item.name),
    }
  })
}

/**
 * Takes something out of the pantry. False when it isn't in it. In turn with
 * adding, so an add can't say it's there while it's being taken out.
 */
export function removeItem(scope: PlanScope, id: number) {
  return repository.changePantry(scope, db =>
    repository.deleteItem(scope, id, db),
  )
}

/**
 * Marks these things in the pantry as someone said on the day `today`, the
 * browser's, that they still have them, so the meals that flagged them no
 * longer do. One that a meal had today used is kept as seen from tomorrow,
 * so that meal stops flagging it, and the rest as seen today, so a meal
 * planned for today and not marked cooked still flags them tomorrow
 * (stillHaveDay). None is kept as seen earlier than it was, so a Still
 * have sent from a page left open can't undo a later one. Gives how many
 * of them are in the pantry, whether their day moved or not. In turn with
 * other changes to it.
 */
export function stillHave(scope: PlanScope, ids: number[], today: string) {
  return repository.changePantry(scope, async db => {
    const rows = await repository.findItemsById(scope, ids, db)
    // None of them is here, so there's nothing to keep and no meal to read
    if (rows.length === 0) return 0
    // Only meals cooked today, as `since` is today too
    const day = toStoredDate(today)
    const meals = await repository.findMealsHad(scope, day, day, db)
    const used = usedToday(
      rows.map(row => toPantryItem(row)),
      meals.map(meal => toPlanMeal(meal)),
      today,
    )

    // What's kept as seen today, then from tomorrow: two writes at most
    for (const usedNow of [false, true]) {
      const kept = rows
        .map(({ id }) => id)
        .filter(id => used.has(id) === usedNow)
      if (kept.length === 0) continue
      const seenOn = toStoredDate(stillHaveDay(today, usedNow))
      await repository.markSeen(scope, kept, seenOn, db)
    }
    return rows.length
  })
}

/**
 * Marks something in the pantry always here, as salt is, so meals never
 * flag it, or not. False when it isn't in the pantry. One write, and no
 * other change reads `always` to write it, so it needn't wait its turn.
 */
export function setAlways(scope: PlanScope, id: number, always: boolean) {
  return repository.setAlways(scope, id, always)
}

/**
 * Sets the days something in the pantry was stored and expires on, or no
 * expiry date without `expiresOn`. False when it isn't in the pantry. One
 * write, so it needn't wait its turn: an add that starts it again is one
 * write too, and each lands whole, in either order.
 */
export function setDates(
  scope: PlanScope,
  id: number,
  { storedOn, expiresOn }: PantryDates,
) {
  return repository.setDates(
    scope,
    id,
    toStoredDate(storedOn),
    expiresOn ? toStoredDate(expiresOn) : undefined,
  )
}

// Rows by their recipe, each recipe's in order. Not Map.groupBy, which
// Node 20 lacks
function byRecipe<T extends { recipeId: number }>(rows: T[]) {
  const grouped = new Map<number, T[]>()
  for (const row of rows) {
    const own = grouped.get(row.recipeId)
    if (own) own.push(row)
    else grouped.set(row.recipeId, [row])
  }
  return grouped
}

/**
 * What each recipe in someone's library needs, the newest first, to count
 * against their pantry in the browser, as the list's At home pairs: the
 * library is every recipe anyone in their household saved, as GET
 * /api/user lists it, or just theirs when they're in none. Each need comes
 * with the swap the pantry's kitchen keeps for it, read once for them all.
 * Past the most read, the oldest are left out, and `partial` says so. The
 * pantry isn't read: the browser asks only when its pantry has something
 * to count.
 */
export async function getRecipeNeeds(userId: number): Promise<RecipeNeeds> {
  const [people, scope] = await Promise.all([
    householdOf(userId),
    planScopeFor(userId),
  ])
  const [{ ids, lines, partial }, kept] = await Promise.all([
    repository.findRecipesToMatch(people.map(person => person.userId)),
    findSwaps(scope),
  ])
  const linesOf = byRecipe(lines)
  const keptOf = byRecipe(kept)
  return {
    recipes: ids.map(recipeId => {
      const own = linesOf.get(recipeId) ?? []
      return {
        recipeId,
        listed: own.length > 0,
        needs: recipeNeeds(own, keptOf.get(recipeId)),
      }
    }),
    partial,
  }
}

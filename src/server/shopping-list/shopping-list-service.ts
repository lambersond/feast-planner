import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import * as repository from './shopping-list-repository'
import { type MealSlot, SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import {
  type ItemUses,
  readItemUses,
  type ShoppingList,
  type ShoppingListState,
} from '@/schemas/shopping-list-schema'
import {
  listKey,
  type MealIngredient,
  shoppingItems,
} from '@/utils/shopping-list'
import type { MealSlot as StoredMealSlot } from '@prisma/client'

export type ShoppingListFailure = { error: 'TOO_MANY_ITEMS'; message: string }

const TOO_MANY_ITEMS: ShoppingListFailure = {
  error: 'TOO_MANY_ITEMS',
  message: `Your list can keep up to ${LIMITS.kept} things you’ve added. Remove some to add more.`,
}

type ListItem = repository.ShoppingListRow['items'][number]

type MealRow = Awaited<
  ReturnType<typeof repository.findMealsWithIngredients>
>[number]

const fromStoredSlot = (slot: StoredMealSlot) => slot.toLowerCase() as MealSlot

// A list is for the shop up to its last day. Once that's passed, the shop's
// over, and the next list is for a new one
const shopOver = (row: { lastDay: Date }, from: string) =>
  fromStoredDate(row.lastDay) < from

// A first letter in lower case is made a capital, unless the next letter is
// a capital already, as in "iPhone charger"
const LOWER_CASE = /^\p{Ll}$/u
const UPPER_CASE = /^\p{Lu}$/u

/**
 * A name as the list keeps it: spaced once, without the full stop or other
 * mark it ends with, as dictation adds, and starting with a capital letter.
 * Empty when nothing's left of it.
 */
function tidyName(name: string) {
  const tidied = name
    .replaceAll(/\s+/g, ' ')
    .replace(/[\s!.?]+$/, '')
    .trim()
  const [first = '', second = ''] = tidied
  return LOWER_CASE.test(first) && !UPPER_CASE.test(second)
    ? first.toLocaleUpperCase('en') + tidied.slice(first.length)
    : tidied
}

// Names that match ignoring case are the same thing, as "milk" is "Milk"
const nameKey = (name: string) => name.toLocaleLowerCase('en')

// What the user added to the list, by name: the one not checked off, when
// there are two
function addedByName(items: ListItem[]) {
  const added = new Map<string, ListItem>()
  for (const item of items) {
    const key = nameKey(item.name)
    if (item.custom && (added.get(key)?.checked ?? true)) added.set(key, item)
  }
  return added
}

/**
 * What adding these names does to the list: the ones to add, once each, and
 * the things added before but checked off, to check back on, since they're
 * needed again. Ones on the list and not checked off are there already.
 */
function sortNames(names: string[], items: ListItem[]) {
  const added = addedByName(items)
  const seen = new Set<string>()
  const add: string[] = []
  const uncheck: number[] = []
  for (const written of names) {
    const name = tidyName(written)
    const key = nameKey(name)
    if (!name || seen.has(key)) continue
    seen.add(key)
    const item = added.get(key)
    if (!item) add.push(name)
    else if (item.checked) uncheck.push(item.id)
  }
  return { add, uncheck }
}

// Each meal's ingredients, as the list combines them
const linesOf = (meals: MealRow[]): MealIngredient[] =>
  meals.flatMap(({ id, recipe }) =>
    recipe.ingredients.map(ingredient => ({
      ...ingredient,
      recipe: recipe.title,
      meal: id,
    })),
  )

// Dishes eaten together share a day and a meal
const mealTimeOf = (meal: MealRow) =>
  `${fromStoredDate(meal.date)} ${meal.slot}`

// Meals by what they share, in the order they come
function groupMeals(meals: MealRow[], keyOf: (meal: MealRow) => string) {
  const groups = new Map<string, MealRow[]>()
  for (const meal of meals) {
    const key = keyOf(meal)
    groups.set(key, [...(groups.get(key) ?? []), meal])
  }
  return [...groups.values()]
}

/**
 * What each meal, and each dish, needs of every thing to buy, by the item's
 * key: the same combining as the whole list, one meal or dish at a time.
 */
function usesOf(meals: MealRow[]) {
  const uses = new Map<string, ItemUses>()
  const useOf = (key: string) => {
    const use = uses.get(key) ?? { meals: [], dishes: [] }
    uses.set(key, use)
    return use
  }

  for (const group of groupMeals(meals, mealTimeOf)) {
    const [{ date, slot }] = group
    for (const item of shoppingItems(linesOf(group))) {
      useOf(item.key).meals.push({
        date: fromStoredDate(date),
        slot: fromStoredSlot(slot),
        amount: item.amount,
        dishes: item.recipes,
      })
    }
  }

  for (const group of groupMeals(meals, meal => String(meal.recipe.id))) {
    const [{ recipe }] = group
    for (const item of shoppingItems(linesOf(group))) {
      useOf(item.key).dishes.push({
        recipeId: recipe.id,
        title: recipe.title,
        amount: item.amount,
        meals: group.length,
      })
    }
  }

  return uses
}

function toShoppingList(row: repository.ShoppingListRow): ShoppingList {
  return {
    firstDay: fromStoredDate(row.firstDay),
    lastDay: fromStoredDate(row.lastDay),
    // Lists made before meals were counted this way count every dish
    meals: row.meals || row.mealIds.length,
    // The key, meals and position only matter to the server
    items: row.items.map(
      ({ id, name, amount, recipes, checked, uses, custom }) => ({
        id,
        name,
        amount,
        recipes,
        checked,
        uses: readItemUses(uses),
        custom,
      }),
    ),
  }
}

/**
 * A list whose shop is over, as the next shop starts it from the day `from`:
 * with no meals, and only what the user added and hasn't checked off. None
 * when that's nothing.
 */
function nextShopOf(
  row: repository.ShoppingListRow,
  from: string,
): ShoppingList | undefined {
  const items = row.items.filter(item => item.custom && !item.checked)
  if (items.length === 0) return
  const day = toStoredDate(from)
  return toShoppingList({
    ...row,
    mealIds: [],
    meals: 0,
    firstDay: day,
    lastDay: day,
    items,
  })
}

/**
 * The user's shopping list, with how many meals they have planned from the
 * day `from` on, and whether meals were added or taken off since it was made.
 * A list whose meals are all over was for an earlier shop, so all that's
 * left of it is what they added and haven't checked off, if anything.
 */
export async function getShoppingList(
  userId: number,
  from: string,
): Promise<ShoppingListState> {
  const [row, planned] = await Promise.all([
    repository.findList(userId),
    repository.findPlannedMealIdsFrom(userId, toStoredDate(from)),
  ])
  if (!row) return { planned: planned.length, changed: false }
  if (shopOver(row, from)) {
    // Shown as the next shop will start, though only adding starts it
    const list = nextShopOf(row, from)
    return { ...(list && { list }), planned: planned.length, changed: false }
  }

  const listed = new Set(row.mealIds)
  // Meals that are over or cooked are still kept, so any gone were taken off
  const kept = await repository.findKeptMealIds(userId, row.mealIds)
  const changed =
    planned.some(id => !listed.has(id)) || row.mealIds.some(id => !kept.has(id))

  return { list: toShoppingList(row), planned: planned.length, changed }
}

/**
 * Makes the user's shopping list from the meals they have planned from the
 * day `from` on, in place of their last one. What they'd checked off stays
 * checked, unless a meal that wasn't on the last list needs it too, or it's
 * now added up with something they hadn't checked off. What they added
 * themselves stays as it was, unless the last shop is over: then only what
 * they hadn't checked off stays.
 * Undefined when nothing's planned.
 */
export async function makeShoppingList(userId: number, from: string) {
  const meals = await repository.findMealsWithIngredients(
    userId,
    toStoredDate(from),
  )
  const last = meals.at(-1)
  if (!last) return
  const uses = usesOf(meals)
  const needs = shoppingItems(linesOf(meals))

  // In turn with adding to the list, so an add can't start a new shop over
  // the list made here, and the list can't be made twice at once
  const row = await repository.changeList(userId, async db => {
    const previous = await repository.findList(userId, db)
    const newShop = !!previous && shopOver(previous, from)

    // The meals each thing checked off was bought for, and each thing not
    // checked off is still needed for, by the key its name has now, so checks
    // carry over when keys are made another way. Things the list now adds up
    // were bought for the meals of each of them checked off, but not for a
    // meal one of them was still needed for. What the user added is for no
    // meal, so its checks stay with it.
    const boughtFor = new Map<string, Set<number>>()
    const neededFor = new Map<string, Set<number>>()
    const fromPlan = previous?.items.filter(item => !item.custom) ?? []
    for (const item of fromPlan) {
      const mealsOf = item.checked ? boughtFor : neededFor
      const key = listKey(item.name)
      mealsOf.set(key, new Set([...(mealsOf.get(key) ?? []), ...item.mealIds]))
    }
    const items = needs.map(({ meals: mealIds, ...item }) => {
      const bought = boughtFor.get(item.key)
      const needed = neededFor.get(item.key)
      return {
        ...item,
        mealIds,
        uses: uses.get(item.key) ?? { meals: [], dishes: [] },
        checked:
          !!bought && mealIds.every(id => bought.has(id) && !needed?.has(id)),
      }
    })

    return repository.saveList(
      userId,
      {
        mealIds: meals.map(meal => meal.id),
        meals: groupMeals(meals, mealTimeOf).length,
        firstDay: toStoredDate(from),
        lastDay: last.date,
        items,
      },
      newShop,
      db,
    )
  })
  return toShoppingList(row)
}

/**
 * Adds things to the user's list, as they named them, for the shop from the
 * day `from` on. Each is tidied, and added once: one they added before and
 * haven't checked off is there already, and one they checked off is checked
 * back on. With no list yet, it makes one with no meals. When the shop is
 * over, a new one starts first, as `getShoppingList` shows it. Adds nothing
 * when it would leave more on the list than the limit.
 */
export function addItems(
  userId: number,
  from: string,
  names: string[],
): Promise<ShoppingList | ShoppingListFailure> {
  return repository.changeList(userId, async db => {
    const row = await repository.findList(userId, db)
    const newShop = !!row && shopOver(row, from)
    // What stays on the list: in a new shop, only what was added and is
    // still needed
    const kept = (row?.items ?? []).filter(
      item => !newShop || (item.custom && !item.checked),
    )
    const { add, uncheck } = sortNames(names, kept)
    const added = kept.filter(item => item.custom).length
    if (added + add.length > LIMITS.kept) return TOO_MANY_ITEMS

    // After everything on the list
    const next = Math.max(-1, ...kept.map(item => item.position)) + 1
    const saved = await repository.addItems(
      userId,
      {
        day: toStoredDate(from),
        newShop,
        add: add.map((name, index) => ({
          key: nameKey(name),
          name,
          position: next + index,
        })),
        uncheck,
      },
      db,
    )
    return toShoppingList(saved)
  })
}

/**
 * Checks an item off the user's list, or back on, in the shop from the day
 * `from` on. When the last shop is over, the new one starts first, as
 * `getShoppingList` shows it, so the check is kept in the shop it was made
 * in. False when the item isn't there.
 */
export function checkItem(
  userId: number,
  id: number,
  checked: boolean,
  from?: string,
) {
  return repository.changeList(userId, async db => {
    // Without the day, as from a page opened before checks sent it, the
    // check goes on the list as it is
    if (from) {
      const row = await repository.findList(userId, db)
      if (row && shopOver(row, from)) {
        await repository.startShop(userId, toStoredDate(from), db)
      }
    }
    return repository.setChecked(userId, id, checked, db)
  })
}

/**
 * Takes something the user added off their list. False when it isn't there,
 * or came from the plan, which it stays on while it's planned. In turn with
 * adding, so an add can't check back on what's being removed.
 */
export function removeItem(userId: number, id: number) {
  return repository.changeList(userId, db =>
    repository.deleteAddedItem(userId, id, db),
  )
}

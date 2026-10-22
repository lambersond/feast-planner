import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import * as repository from './shopping-list-repository'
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
import type { MealSlot } from '@/constants'
import type { MealSlot as StoredMealSlot } from '@prisma/client'

type MealRow = Awaited<
  ReturnType<typeof repository.findMealsWithIngredients>
>[number]

const fromStoredSlot = (slot: StoredMealSlot) => slot.toLowerCase() as MealSlot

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
    // The key and meals only matter to the server
    items: row.items.map(({ id, name, amount, recipes, checked, uses }) => ({
      id,
      name,
      amount,
      recipes,
      checked,
      uses: readItemUses(uses),
    })),
  }
}

/**
 * The user's shopping list, with how many meals they have planned from the
 * day `from` on, and whether meals were added or taken off since it was made.
 * A list whose meals are all over was for an earlier shop, so there's none.
 */
export async function getShoppingList(
  userId: number,
  from: string,
): Promise<ShoppingListState> {
  const [row, planned] = await Promise.all([
    repository.findList(userId),
    repository.findPlannedMealIdsFrom(userId, toStoredDate(from)),
  ])
  if (!row || fromStoredDate(row.lastDay) < from) {
    return { planned: planned.length, changed: false }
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
 * now added up with something they hadn't checked off.
 * Undefined when nothing's planned.
 */
export async function makeShoppingList(userId: number, from: string) {
  const [meals, previous] = await Promise.all([
    repository.findMealsWithIngredients(userId, toStoredDate(from)),
    repository.findList(userId),
  ])
  const last = meals.at(-1)
  if (!last) return

  // The meals each thing checked off was bought for, and each thing not
  // checked off is still needed for, by the key its name has now, so checks
  // carry over when keys are made another way. Things the list now adds up
  // were bought for the meals of each of them checked off, but not for a meal
  // one of them was still needed for.
  const boughtFor = new Map<string, Set<number>>()
  const neededFor = new Map<string, Set<number>>()
  for (const item of previous?.items ?? []) {
    const mealsOf = item.checked ? boughtFor : neededFor
    const key = listKey(item.name)
    mealsOf.set(key, new Set([...(mealsOf.get(key) ?? []), ...item.mealIds]))
  }
  const uses = usesOf(meals)
  const items = shoppingItems(linesOf(meals)).map(
    ({ meals: mealIds, ...item }) => {
      const bought = boughtFor.get(item.key)
      const needed = neededFor.get(item.key)
      return {
        ...item,
        mealIds,
        uses: uses.get(item.key) ?? { meals: [], dishes: [] },
        checked:
          !!bought && mealIds.every(id => bought.has(id) && !needed?.has(id)),
      }
    },
  )

  const row = await repository.saveList(userId, {
    mealIds: meals.map(meal => meal.id),
    meals: groupMeals(meals, mealTimeOf).length,
    firstDay: toStoredDate(from),
    lastDay: last.date,
    items,
  })
  return toShoppingList(row)
}

/** Checks an item off the user's list, or back on. False when it isn't there. */
export function checkItem(userId: number, id: number, checked: boolean) {
  return repository.setChecked(userId, id, checked)
}

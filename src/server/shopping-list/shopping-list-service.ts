import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import * as repository from './shopping-list-repository'
import { shoppingItems } from '@/utils/shopping-list'
import type {
  ShoppingList,
  ShoppingListState,
} from '@/schemas/shopping-list-schema'

function toShoppingList(row: repository.ShoppingListRow): ShoppingList {
  return {
    firstDay: fromStoredDate(row.firstDay),
    lastDay: fromStoredDate(row.lastDay),
    meals: row.mealIds.length,
    // The key and meals only matter to the server
    items: row.items.map(({ id, name, amount, recipes, checked }) => ({
      id,
      name,
      amount,
      recipes,
      checked,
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
 * checked, unless a meal that wasn't on the last list needs it too.
 * Undefined when nothing's planned.
 */
export async function makeShoppingList(userId: number, from: string) {
  const [meals, previous] = await Promise.all([
    repository.findMealsWithIngredients(userId, toStoredDate(from)),
    repository.findList(userId),
  ])
  const last = meals.at(-1)
  if (!last) return

  // The meals each thing checked off was bought for
  const boughtFor = new Map(
    previous?.items
      .filter(item => item.checked)
      .map(item => [item.key, new Set(item.mealIds)]),
  )
  const items = shoppingItems(
    meals.flatMap(({ id, recipe }) =>
      recipe.ingredients.map(ingredient => ({
        ...ingredient,
        recipe: recipe.title,
        meal: id,
      })),
    ),
  ).map(({ meals: mealIds, ...item }) => {
    const bought = boughtFor.get(item.key)
    return {
      ...item,
      mealIds,
      checked: !!bought && mealIds.every(id => bought.has(id)),
    }
  })

  const row = await repository.saveList(userId, {
    mealIds: meals.map(meal => meal.id),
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

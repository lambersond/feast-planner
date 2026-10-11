import { compareMealTimes, mealWhen } from '@/utils/meal-schedule'
import type { ShoppingListItem } from '@/schemas/shopping-list-schema'

/** How the list is laid out: each item once, A to Z, or by meal or dish. */
export type Grouping = 'item' | 'meal' | 'dish'

/** One thing a meal or dish needs, and how much of it. */
export type GroupRow = {
  item: ShoppingListItem
  amount: string
  /** Which dishes need it, when it's for some of the meal's dishes. */
  note: string
}

export type ListGroup = {
  key: string
  title: string
  /** Such as the meal's dishes, or how many meals a dish is planned for. */
  detail: string
  rows: GroupRow[]
}

const byName = (a: string, b: string) => a.localeCompare(b)

/** Whether the list knows what each meal and dish needs, to group it. */
export const canGroup = (items: ShoppingListItem[]) =>
  items.some(item => item.uses.meals.length > 0)

/** What each planned meal needs, the earliest meal first. */
export function groupsByMeal(items: ShoppingListItem[], now: Date) {
  const groups = new Map<
    string,
    {
      date: string
      slot: ShoppingListItem['uses']['meals'][number]['slot']
      dishes: Set<string>
      uses: { item: ShoppingListItem; amount: string; dishes: string[] }[]
    }
  >()
  for (const item of items) {
    for (const { date, slot, amount, dishes } of item.uses.meals) {
      const key = `${date} ${slot}`
      const group = groups.get(key) ?? {
        date,
        slot,
        dishes: new Set(),
        uses: [],
      }
      for (const dish of dishes) group.dishes.add(dish)
      group.uses.push({ item, amount, dishes })
      groups.set(key, group)
    }
  }

  return [...groups.entries()]
    .toSorted(([, a], [, b]) => compareMealTimes(a, b))
    .map(([key, group]): ListGroup => ({
      key,
      title: mealWhen(group, now),
      detail: [...group.dishes].toSorted(byName).join(', '),
      rows: group.uses.map(({ item, amount, dishes }) => ({
        item,
        amount,
        note: group.dishes.size > 1 ? dishes.toSorted(byName).join(', ') : '',
      })),
    }))
}

/** What each dish needs, for every meal it's planned for, A to Z. */
export function groupsByDish(items: ShoppingListItem[]) {
  const groups = new Map<number, ListGroup>()
  for (const item of items) {
    for (const { recipeId, title, amount, meals } of item.uses.dishes) {
      const group = groups.get(recipeId) ?? {
        key: String(recipeId),
        title,
        detail: meals > 1 ? `${meals} meals` : '',
        rows: [],
      }
      group.rows.push({ item, amount, note: '' })
      groups.set(recipeId, group)
    }
  }

  return [...groups.values()].toSorted((a, b) => byName(a.title, b.title))
}

/** What's left to buy, under each group's title, for copying. */
export function groupedText(groups: ListGroup[]) {
  return groups
    .flatMap(({ title, rows }) => {
      const left = rows.filter(({ item }) => !item.checked)
      if (left.length === 0) return []
      const lines = left.map(({ item, amount }) =>
        amount ? `${item.name}, ${amount}` : item.name,
      )
      return [[title, ...lines].join('\n')]
    })
    .join('\n\n')
}

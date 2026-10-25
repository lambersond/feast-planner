import { compareMealTimes, mealWhen } from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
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

/** The title for what the person added to their own list themselves. */
export const ADDED_BY_YOU = 'Added by you'

/**
 * The title for what members added to the household's list themselves. It
 * names nobody, as the list doesn't keep who added what.
 */
export const ADDED_BY_HAND = 'Added by hand'

/** What's said of things added to a plan's list, rather than planned. */
export const addedTitle = (scope: PlanScopeName) =>
  scope === 'household' ? ADDED_BY_HAND : ADDED_BY_YOU

/** Whether the list knows what each meal and dish needs, to group it. */
export const canGroup = (items: ShoppingListItem[]) =>
  items.some(item => item.uses.meals.length > 0)

/** Each thing once, A to Z as the server sorts, whoever added it. */
export const byItem = (items: ShoppingListItem[]) =>
  items.toSorted((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )

// What people added themselves, first, in the order they added it, under
// `title`. It's for no meal or dish, so it's a group of its own.
function addedGroups(items: ShoppingListItem[], title: string): ListGroup[] {
  const added = items
    .filter(item => item.custom)
    .toSorted((a, b) => a.id - b.id)
  if (added.length === 0) return []
  return [
    {
      key: 'added',
      title,
      detail: '',
      rows: added.map(item => ({ item, amount: '', note: '' })),
    },
  ]
}

/**
 * What each planned meal needs, the earliest meal first, after what people
 * added themselves, under `added`.
 */
export function groupsByMeal(
  items: ShoppingListItem[],
  now: Date,
  added: string,
) {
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

  const meals = [...groups.entries()]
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
  return [...addedGroups(items, added), ...meals]
}

/**
 * What each dish needs, for every meal it's planned for, A to Z, after what
 * people added themselves, under `added`.
 */
export function groupsByDish(items: ShoppingListItem[], added: string) {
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

  const dishes = [...groups.values()].toSorted((a, b) =>
    byName(a.title, b.title),
  )
  return [...addedGroups(items, added), ...dishes]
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

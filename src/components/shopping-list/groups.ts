import { formatAmount } from '@/utils/format-amount'
import { compareMealTimes, mealWhen } from '@/utils/meal-schedule'
import type { ListGroup, ListItem } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingListItem } from '@/schemas/types'

const byName = (a: string, b: string) => a.localeCompare(b)

// Where the household's and the person's own are alike, the household's
// goes first
const householdFirst = (a: { own: boolean }, b: { own: boolean }) =>
  Number(a.own) - Number(b.own)

// The household's list, then the person's own
const PLANS: PlanScopeName[] = ['household', 'me']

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

// A group's title, which says when it's of the person's own list, beside
// the household's, as in "Dinner tonight · Just you"
const titleOf = (title: string, own: boolean) =>
  own ? `${title} · Just you` : title

/** Whether the list knows what each meal and dish needs, to group it. */
export const canGroup = (items: ShoppingListItem[]) =>
  items.some(item => item.uses.meals.length > 0)

/**
 * Each thing once a list, A to Z as the server sorts, whoever added it. The
 * same thing on the household's list and the person's own is two lines,
 * the household's first and the person's own right after it, however each
 * is written: their own "Onion" goes under the household's "Onions", not
 * above "Onion powder".
 */
export function byItem(items: ListItem[]) {
  // The household's name for each thing on its list, by key. A key of ''
  // says nothing of what it is, so it pairs with nothing.
  const shared = new Map<string, string>()
  for (const item of items) {
    if (!item.own && item.key && !shared.has(item.key)) {
      shared.set(item.key, item.name)
    }
  }
  const sortName = (item: ListItem) =>
    (item.own ? shared.get(item.key) : undefined) ?? item.name
  return items.toSorted(
    (a, b) =>
      sortName(a).localeCompare(sortName(b), 'en', { sensitivity: 'base' }) ||
      householdFirst(a, b),
  )
}

// In the order they were added: by the server's ids, which count up, and
// after them what was added offline and is waiting to sync, whose ids
// count down from below zero
const addedOrder = (a: ListItem, b: ListItem) =>
  Number(a.adding ?? false) - Number(b.adding ?? false) ||
  Math.abs(a.id) - Math.abs(b.id)

// What people added themselves, first, the household's list's then the
// person's own, each in the order it was added, under what's said of it.
// It's for no meal or dish, so each list's is a group of its own.
function addedGroups(items: ListItem[]): ListGroup[] {
  return PLANS.flatMap(scope => {
    const added = items
      .filter(item => item.custom && item.scope === scope)
      .toSorted(addedOrder)
    if (added.length === 0) return []
    return [
      {
        key: `${scope} added`,
        title: titleOf(addedTitle(scope), added[0].own),
        detail: '',
        rows: added.map(item => ({ item, amount: '', note: '' })),
      },
    ]
  })
}

/**
 * What each planned meal needs, the earliest meal first, after what people
 * added themselves. Each list's meals are its own groups, so a meal on the
 * person's own plan at the same time as one on the household's comes after
 * it.
 */
export function groupsByMeal(items: ListItem[], now: Date) {
  const groups = new Map<
    string,
    {
      own: boolean
      date: string
      slot: ShoppingListItem['uses']['meals'][number]['slot']
      dishes: Set<string>
      uses: { item: ListItem; amount: string; dishes: string[] }[]
    }
  >()
  for (const item of items) {
    for (const { date, slot, amount, dishes } of item.uses.meals) {
      const key = `${item.scope} ${date} ${slot}`
      const group = groups.get(key) ?? {
        own: item.own,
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
    .toSorted(([, a], [, b]) => compareMealTimes(a, b) || householdFirst(a, b))
    .map(([key, group]): ListGroup => ({
      key,
      title: titleOf(mealWhen(group, now), group.own),
      detail: [...group.dishes].toSorted(byName).join(', '),
      rows: group.uses.map(({ item, amount, dishes }) => ({
        item,
        amount,
        note: group.dishes.size > 1 ? dishes.toSorted(byName).join(', ') : '',
      })),
    }))
  return [...addedGroups(items), ...meals]
}

/**
 * What each dish needs, for every meal it's planned for, A to Z, after what
 * people added themselves. A dish on the household's plan and the person's
 * own is two groups, the household's first.
 */
export function groupsByDish(items: ListItem[]) {
  const groups = new Map<string, ListGroup & { dish: string; own: boolean }>()
  for (const item of items) {
    for (const { recipeId, title, amount, meals } of item.uses.dishes) {
      const key = `${item.scope} ${recipeId}`
      const group = groups.get(key) ?? {
        key,
        title: titleOf(title, item.own),
        dish: title,
        own: item.own,
        detail: meals > 1 ? `${meals} meals` : '',
        rows: [],
      }
      group.rows.push({ item, amount, note: '' })
      groups.set(key, group)
    }
  }

  const dishes: ListGroup[] = [...groups.values()].toSorted(
    (a, b) => byName(a.dish, b.dish) || householdFirst(a, b),
  )
  return [...addedGroups(items), ...dishes]
}

/**
 * A thing to buy, with how much of it when that's known, for copying, the
 * amount as the list shows it. A line of the person's own list beside the
 * household's says so.
 */
export function itemLine(item: ListItem, amount: string) {
  const line = amount ? `${item.name}, ${formatAmount(amount)}` : item.name
  return item.own ? `${line} (just you)` : line
}

/** What's left to buy, under each group's title, for copying. */
export function groupedText(groups: ListGroup[]) {
  return groups
    .flatMap(({ title, rows }) => {
      const left = rows.filter(({ item }) => !item.checked)
      if (left.length === 0) return []
      const lines = left.map(({ item, amount }) => itemLine(item, amount))
      return [[title, ...lines].join('\n')]
    })
    .join('\n\n')
}

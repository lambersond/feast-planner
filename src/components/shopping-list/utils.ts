import {
  byItem,
  canGroup,
  groupedText,
  groupsByDish,
  groupsByMeal,
  itemLine,
} from './groups'
import { mealCount, throughDay } from '@/utils/meal-schedule'
import type { Grouping, ItemsChange, ListView, LoadedList } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { ShoppingList, ShoppingListItem } from '@/schemas/types'

/**
 * How many meals the list is for, and through when. Under whose list it is,
 * it needn't say "For" again.
 */
export const mealsFor = (list: ShoppingList, now: Date, underOwner: boolean) =>
  `${underOwner ? '' : 'For '}${mealCount(list.meals)} ${throughDay(list.lastDay, now)}`

/** Why the list could do with being made again, once its plan's changed. */
export const planChanged = (scope: PlanScopeName) =>
  `${scope === 'household' ? 'The household’s' : 'Your'} meal plan has changed since this list was made. Updating it keeps the checks, except on things the new meals need.`

// The meals or dishes of a list that can be grouped, as chosen
function groupsIn(
  items: ShoppingListItem[],
  grouping: Grouping,
  now: Date,
  addedBy: string,
) {
  if (grouping === 'meal') return groupsByMeal(items, now, addedBy)
  if (grouping === 'dish') return groupsByDish(items, addedBy)
}

/**
 * What the list shows, grouped as chosen when it can be, with what people
 * added themselves under `addedBy`.
 */
export function listView(
  list: ShoppingList | undefined,
  grouping: Grouping,
  now: Date,
  addedBy: string,
): ListView {
  const items = list?.items ?? []
  const toBuy = byItem(items.filter(item => !item.checked))
  // A list of only what people added has nothing to group by
  const fromRecipes = items.some(item => !item.custom)
  const groupable = fromRecipes && canGroup(items)
  const groups = groupable ? groupsIn(items, grouping, now, addedBy) : undefined
  const listed = items.length > 0

  return {
    toBuy,
    done: byItem(items.filter(item => item.checked)),
    fromRecipes,
    // Nothing planned, and nothing added
    empty: !list || (list.meals === 0 && items.length === 0),
    noIngredients: (list?.meals ?? 0) > 0 && !fromRecipes,
    madeBeforeGrouping: fromRecipes && grouping !== 'item' && !groupable,
    groups,
    aToZ: listed && !groups,
    gotEverything: listed && toBuy.length === 0,
  }
}

/** The list as text, for copying, grouped as it's shown or A to Z. */
export const listText = ({ groups, toBuy }: ListView) =>
  groups
    ? groupedText(groups)
    : toBuy.map(item => itemLine(item.name, item.amount)).join('\n')

/** The list shown with its items changed, when there's a list shown. */
export const withItems = (
  loaded: LoadedList,
  change: ItemsChange,
): LoadedList =>
  loaded.status === 'ready' && loaded.state.list
    ? {
        ...loaded,
        state: {
          ...loaded.state,
          list: {
            ...loaded.state.list,
            items: change(loaded.state.list.items),
          },
        },
      }
    : loaded

/** Checks an item off, or back on. */
export const checkedAs =
  (id: number, checked: boolean): ItemsChange =>
  items =>
    items.map(item => (item.id === id ? { ...item, checked } : item))

/** Takes an item off. */
export const without =
  (id: number): ItemsChange =>
  items =>
    items.filter(item => item.id !== id)

/** Puts an item back where it was, unless it's back already. */
export const putBack =
  (item: ShoppingListItem, at: number): ItemsChange =>
  items =>
    items.some(other => other.id === item.id)
      ? items
      : items.toSpliced(Math.max(at, 0), 0, item)

/** Shows the list an add returns, unless another plan's list shows by then. */
export const withAdded = (
  loaded: LoadedList,
  key: string,
  list: ShoppingList,
): LoadedList =>
  loaded.status === 'ready' && loaded.key === key
    ? { ...loaded, state: { ...loaded.state, list } }
    : loaded

/** Shows the list just made, unless another plan's list shows by then. */
export const withMade = (
  loaded: LoadedList,
  key: string,
  made: ShoppingList,
  scope: PlanScopeName,
): LoadedList =>
  loaded.key === key
    ? {
        key,
        status: 'ready',
        state: { list: made, planned: made.meals, changed: false, scope },
      }
    : loaded

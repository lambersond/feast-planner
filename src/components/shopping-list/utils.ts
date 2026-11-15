import { partItems, plannedMeals } from './both-lists'
import {
  byItem,
  canGroup,
  groupedText,
  groupsByDish,
  groupsByMeal,
  itemLine,
} from './groups'
import type {
  Grouping,
  ItemsChange,
  ListItem,
  ListPart,
  ListView,
  LoadedLists,
} from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  ShoppingList,
  ShoppingListItem,
  ShoppingListState,
} from '@/schemas/types'

// The meals or dishes of lists that can be grouped, as chosen
function groupsIn(items: ListItem[], grouping: Grouping, now: Date) {
  if (grouping === 'meal') return groupsByMeal(items, now)
  if (grouping === 'dish') return groupsByDish(items)
}

// Things from recipes, without what each meal and dish needs of them, as
// on a list made before it could be grouped
const madeBeforeGrouping = (items: ShoppingListItem[] = []) =>
  items.some(item => !item.custom) && !canGroup(items)

/**
 * What the lists show as one, grouped as chosen when they can be: each
 * thing on each list, the household's before the person's own where
 * they're alike.
 */
export function listView(
  parts: ListPart[],
  grouping: Grouping,
  now: Date,
): ListView {
  const items = partItems(parts)
  const meals = plannedMeals(parts)?.meals ?? 0
  const toBuy = byItem(items.filter(item => !item.checked))
  // Lists of only what people added have nothing to group by
  const fromRecipes = items.some(item => !item.custom)
  // Grouped only when every list can be, so nothing's left out of a group
  const groupable =
    fromRecipes &&
    !parts.some(({ state }) => madeBeforeGrouping(state.list?.items))
  const groups = groupable ? groupsIn(items, grouping, now) : undefined
  const listed = items.length > 0

  return {
    toBuy,
    done: byItem(items.filter(item => item.checked)),
    total: items.length,
    fromRecipes,
    // Nothing planned, and nothing added
    empty: meals === 0 && !listed,
    noIngredients: meals > 0 && !fromRecipes,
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
    : toBuy.map(item => itemLine(item, item.amount)).join('\n')

/** The lists shown with one plan's items changed, when its list shows. */
export function withItems(
  loaded: LoadedLists,
  scope: PlanScopeName,
  change: ItemsChange,
): LoadedLists {
  const state = loaded.status === 'ready' ? loaded.lists[scope] : undefined
  if (loaded.status !== 'ready' || !state?.list) return loaded
  const list = { ...state.list, items: change(state.list.items) }
  return { ...loaded, lists: { ...loaded.lists, [scope]: { ...state, list } } }
}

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

// The lists shown with a plan's as it is now, unless they were loaded again
// since `key`'s. Once it's there, it's no longer said it couldn't be loaded.
function withList(
  loaded: LoadedLists,
  key: string,
  scope: PlanScopeName,
  state: ShoppingListState,
): LoadedLists {
  if (loaded.status !== 'ready' || loaded.key !== key) return loaded
  const { failed } = loaded.lists
  return {
    ...loaded,
    lists: {
      ...loaded.lists,
      [scope]: state,
      failed: failed === scope ? undefined : failed,
    },
  }
}

/**
 * Shows the list of the plan an add returns, which it made when there
 * wasn't one, unless the lists were loaded again since.
 */
export function withAdded(
  loaded: LoadedLists,
  key: string,
  scope: PlanScopeName,
  list: ShoppingList,
): LoadedLists {
  const shown = loaded.status === 'ready' ? loaded.lists[scope] : undefined
  const state = { planned: list.meals, changed: false, ...shown, list }
  return withList(loaded, key, scope, state)
}

/** Shows a plan's list just made, unless the lists were loaded again since. */
export const withMade = (
  loaded: LoadedLists,
  key: string,
  scope: PlanScopeName,
  made: ShoppingList,
): LoadedLists =>
  withList(loaded, key, scope, {
    list: made,
    planned: made.meals,
    changed: false,
  })

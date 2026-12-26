import { partItems, plannedMeals } from './both-lists'
import {
  byItem,
  canGroup,
  groupedText,
  groupsByDish,
  groupsByMeal,
  itemLine,
} from './groups'
import { PANTRY_LIMITS } from '@/constants'
import type {
  AtHomeRow,
  Grouping,
  ItemsChange,
  ListItem,
  ListPart,
  ListView,
  LoadedLists,
  PantryChange,
  PutAwayItem,
  ShownLists,
} from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  PantryItem,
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

/** Which line of which list it is, as ids count on each list alone. */
export const lineId = ({ scope, id }: ListItem) => `${scope} ${id}`

/**
 * What the lists show as one, grouped as chosen when they can be: each
 * thing on each list, the household's before the person's own where
 * they're alike. What's `atHome` is left out of what's to buy, the groups
 * and the count, but still counts as on the lists, so a list of only what
 * the pantry has isn't said to be empty or to list no ingredients.
 */
export function listView(
  parts: ListPart[],
  grouping: Grouping,
  now: Date,
  atHome: AtHomeRow[] = [],
): ListView {
  const items = partItems(parts)
  const home = new Set(
    atHome.flatMap(row => row.lines.map(line => lineId(line))),
  )
  const shown = items.filter(item => !home.has(lineId(item)))
  const meals = plannedMeals(parts)?.meals ?? 0
  const toBuy = byItem(shown.filter(item => !item.checked))
  const done = byItem(shown.filter(item => item.checked))
  // Lists of only what people added have nothing to group by
  const fromRecipes = items.some(item => !item.custom)
  // Grouped only when every list can be, so nothing's left out of a group
  const groupable =
    fromRecipes &&
    !parts.some(({ state }) => madeBeforeGrouping(state.list?.items))
  const groups = groupable ? groupsIn(shown, grouping, now) : undefined
  const listed = items.length > 0
  // Nothing's left to buy, so it's everything checked off or at home
  const nothingLeft = listed && toBuy.length === 0

  return {
    toBuy,
    done,
    atHome,
    total: shown.length,
    fromRecipes,
    // Nothing planned, and nothing added
    empty: meals === 0 && !listed,
    noIngredients: meals > 0 && !fromRecipes,
    madeBeforeGrouping: fromRecipes && grouping !== 'item' && !groupable,
    groups,
    aToZ: listed && !groups,
    gotEverything: nothingLeft && done.length > 0,
    allAtHome: nothingLeft && done.length === 0 && atHome.length > 0,
  }
}

/**
 * What the header says is left off, as "4 things are left off because
 * they’re in your pantry.", counting each thing once.
 */
export const leftOffText = (count: number) =>
  count === 1
    ? '1 thing is left off because it’s in your pantry.'
    : `${count} things are left off because they’re in your pantry.`

/**
 * What Buy it says it did, as "Olive oil is on To buy and out of your
 * pantry."
 */
export const boughtMessage = (name: string) =>
  `${name} is on To buy and out of your pantry.`

/**
 * What's ticked on the lists that's in neither the pantry nor `offered`, to
 * put in the pantry after a shop: once for each key, named as the
 * household's list names it, A to Z. Not a thing with a key of '', which
 * says nothing of what it is, nor one named at more length than the pantry
 * keeps, as a recipe's can be: the pantry couldn't keep either.
 */
export function toPutAway(
  parts: ListPart[],
  pantryKeys: Set<string>,
  offered = new Set<string>(),
): PutAwayItem[] {
  const toPut = new Map<string, PutAwayItem>()
  for (const { checked, key, name } of partItems(parts)) {
    const left = !pantryKeys.has(key) && !offered.has(key) && !toPut.has(key)
    const keepable = key && name.length <= PANTRY_LIMITS.length
    if (checked && keepable && left) toPut.set(key, { key, name })
  }
  return [...toPut.values()].toSorted((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )
}

/**
 * What the button that puts what's ticked in the pantry says: "Add 3 to
 * pantry", or with nothing ticked, "Add to pantry".
 */
export const addToPantryLabel = (count: number) =>
  count > 0 ? `Add ${count} to pantry` : 'Add to pantry'

/**
 * The list as text, for copying, grouped as it's shown or A to Z: what's
 * left to buy, so not what's at home.
 */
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

/**
 * The lists a quiet reload loaded, keeping the pantry shown when only the
 * pantry couldn't be loaded, so what's left off doesn't all move back to
 * what's to buy mid-shop for one failed request.
 */
export function withLastPantry(
  lists: ShownLists,
  shown: LoadedLists,
): ShownLists {
  const pantry = shown.status === 'ready' ? shown.lists.pantry : undefined
  if (!lists.pantryFailed || !pantry) return lists
  return { ...lists, pantry, pantryFailed: undefined }
}

/** The lists shown with their pantry's things changed, when it shows. */
export function withPantry(
  loaded: LoadedLists,
  change: PantryChange,
): LoadedLists {
  const pantry = loaded.status === 'ready' ? loaded.lists.pantry : undefined
  if (loaded.status !== 'ready' || !pantry) return loaded
  const items = change(pantry.items)
  return { ...loaded, lists: { ...loaded.lists, pantry: { ...pantry, items } } }
}

/** Takes things out of the pantry. */
export const outOfPantry =
  (ids: number[]): PantryChange =>
  items =>
    items.filter(item => !ids.includes(item.id))

/** Puts things back in the pantry, unless they're back already. */
export const backInPantry =
  (back: PantryItem[]): PantryChange =>
  items => [
    ...items,
    ...back.filter(item => !items.some(other => other.id === item.id)),
  ]

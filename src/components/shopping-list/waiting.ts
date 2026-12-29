import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import { itemNameKey, tidyItemName } from '@/utils/shopping-item-name'
import type { MarkedItem, ShownLists } from './types'
import type { ShoppingList } from '@/schemas/types'
import type { OutboxChange } from '@/utils/shopping-list-outbox/types'

// A line added offline has an id below zero, so it's never one the server
// gave, from its change's place in the outbox and its name's in the change
const waitingId = (change: OutboxChange, index: number) =>
  -(change.id * LIMITS.perAdd + index + 1)

// A list made by adding to a plan's that has none, as the server makes one
const newList = (from: string): ShoppingList => ({
  firstDay: from,
  lastDay: from,
  meals: 0,
  items: [],
})

// One name added, as the server adds it: tidied, and once. One added
// before and checked off is checked back on, as it's needed again; one
// that's on the list and not checked off is there already.
function withName(items: MarkedItem[], name: string, id: number): MarkedItem[] {
  const key = itemNameKey(name)
  const alike = items.filter(
    item => item.custom && itemNameKey(item.name) === key,
  )
  if (alike.some(item => !item.checked)) return items
  const checkedOff = alike.at(-1)
  if (checkedOff) {
    return items.map(item =>
      item === checkedOff ? { ...item, checked: false, waiting: true } : item,
    )
  }
  // Until it syncs, its name in lower case is its key and its match
  const line: MarkedItem = {
    id,
    key,
    match: key,
    name,
    amount: '',
    recipes: [],
    checked: false,
    uses: { meals: [], dishes: [] },
    custom: true,
    waiting: true,
    adding: true,
  }
  return [...items, line]
}

function withAdded(
  items: MarkedItem[],
  change: Extract<OutboxChange, { kind: 'add' }>,
) {
  let shown = items
  for (const [index, written] of change.names.entries()) {
    const name = tidyItemName(written)
    if (name) shown = withName(shown, name, waitingId(change, index))
  }
  return shown
}

// The items of a list with one change made to them
function changed(items: MarkedItem[], change: OutboxChange): MarkedItem[] {
  switch (change.kind) {
    case 'check': {
      const { itemId, checked } = change
      return items.map(item =>
        item.id === itemId ? { ...item, checked, waiting: true } : item,
      )
    }
    case 'remove': {
      return items.filter(item => item.id !== change.itemId)
    }
    case 'add': {
      return withAdded(items, change)
    }
  }
}

/**
 * The lists as they show with the changes waiting on the device to sync,
 * in the order they were made, each on its own plan's list, marked as
 * waiting: a check checks a line off or back on; a remove takes it off;
 * an add puts each name on as a line of its own, unless it's there
 * already. What's changed of a line that isn't shown, as one gone from the
 * list since, or a list that couldn't be loaded, isn't shown either.
 */
export function withWaiting(
  lists: ShownLists,
  changes: OutboxChange[],
): ShownLists {
  let shown = lists
  for (const change of changes) {
    const state = shown[change.scope]
    const list =
      state?.list ?? (change.kind === 'add' ? newList(change.from) : undefined)
    if (!state || !list) continue
    const items = changed(list.items, change)
    shown = { ...shown, [change.scope]: { ...state, list: { ...list, items } } }
  }
  return shown
}

import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import { tidyItemName } from '@/utils/shopping-item-name'
import type { ShoppingList, ShoppingListItem } from '@/schemas/types'

// Past a few, how many reads better than every name
const FEW = 3

// Such as "Milk, Eggs and Bread", or "4 things"
function thingsPhrase(names: string[]) {
  if (names.length > FEW) return `${names.length} things`
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('en') === b.toLocaleLowerCase('en')

const isOn = (item: ShoppingListItem) => item.custom && !item.checked

// What the add put on the list: things new to it, and things that were
// checked off but are needed again. Only what was sent counts, as what was
// added on another device since this list was shown is new to it too.
function newlyOn(
  names: string[],
  before: ShoppingList | undefined,
  after: ShoppingList,
) {
  const wereOn = new Set(
    before?.items.filter(item => isOn(item)).map(item => item.id),
  )
  return after.items.filter(
    item =>
      isOn(item) &&
      !wereOn.has(item.id) &&
      names.some(name => sameName(item.name, name)),
  )
}

/**
 * What to say once things are added, comparing the list before and after,
 * and saying so when they went on the person's own list, `justForYou`,
 * rather than the household's.
 */
export function addedMessage(
  names: string[],
  before: ShoppingList | undefined,
  after: ShoppingList,
  justForYou = false,
) {
  const added = newlyOn(names, before, after).map(item => item.name)
  if (added.length > 0) {
    return `Added ${thingsPhrase(added)}${justForYou ? ', just for you' : ''}.`
  }

  // As the list has them, which can differ from how they were written
  const already = names.map(
    name =>
      after.items.find(item => item.custom && sameName(item.name, name))
        ?.name ?? name,
  )
  const list = justForYou ? 'your own list' : 'the list'
  return `${thingsPhrase(already)} ${already.length === 1 ? 'is' : 'are'} already on ${list}.`
}

/**
 * What to say once things are kept on the device to add once there's a
 * connection, as offline, named as the list will have them, saying so when
 * they're for the person's own list, `justForYou`, rather than the
 * household's.
 */
export const waitingToAdd = (names: string[], justForYou = false) =>
  `${thingsPhrase(names.map(name => tidyItemName(name)))} will be added${justForYou ? ', just for you,' : ''} once you’re connected.`

/** Said after an add that left some of what was written for the next. */
export const LEFT_OVER = `You can add up to ${LIMITS.perAdd} at once, so the rest are left to add.`

/** Under the things to add, when there are more than one add takes. */
export const leftForNext = (count: number) =>
  `${count} more ${count === 1 ? 'is' : 'are'} left for the next add.`

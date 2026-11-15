// Each list of things to buy, A to Z or in a group
export const LIST_STYLES =
  'divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'

/**
 * What's said when the list can't be loaded or changed, where the API
 * doesn't say why.
 */
export const FAILED = {
  load: 'Your shopping list couldn’t be loaded. Refresh the page to try again.',
  // When one of the household's list and the person's own loads, but not
  // the other
  loadHousehold:
    'The household’s list couldn’t be loaded. Refresh to try again.',
  loadOwn: 'Your own list couldn’t be loaded. Refresh to try again.',
  make: 'Your shopping list couldn’t be made. Try again.',
  check: 'That couldn’t be saved. Try again.',
  add: 'That couldn’t be added. Try again.',
  remove: 'That couldn’t be removed. Try again.',
} as const

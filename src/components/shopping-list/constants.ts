import { OFFLINE_MESSAGE } from '@/constants/offline'
import { PANTRY_NOT_SAVED } from '@/utils/pantry-api'

// Each list of things to buy, A to Z or in a group
export const LIST_STYLES =
  'divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'

/** Where the header's Check them goes: the section of what's at home. */
export const AT_HOME_ID = 'at-home'

/**
 * The checkboxes of the rows shown, in the order they're shown, and not the
 * page's other checkboxes, as the Just for me switch.
 */
export const CHECKBOXES = 'li input[type="checkbox"]'

/**
 * The name the At home rows' Buy it buttons carry, so where focus goes after
 * one's bought can find the next.
 */
export const BUY_IT_NAME = 'buy-it'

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
  // While the pantry can't be loaded, the lists show everything
  pantry: 'Your pantry couldn’t be loaded, so nothing is left off.',
  // A change to the pantry, as Buy it, Still have or Put in pantry
  pantryChange: PANTRY_NOT_SAVED,
  // Changing the pantry needs a connection, but the list doesn't
  buyItOffline: `${OFFLINE_MESSAGE} You can still add it to the list above.`,
} as const

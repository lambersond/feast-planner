/**
 * What the service worker keeps on the device for offline use, and what the
 * app tells it, shared by the worker and the app.
 */

/**
 * The caches of what the person has seen, which are theirs: the pages, the
 * data behind them, with the session, and the photos. Signing out deletes
 * them, as does someone else signing in on the device.
 */
export const PERSONAL_CACHES = {
  pages: 'feast-planner-pages',
  data: 'feast-planner-data',
  photos: 'feast-planner-photos',
} as const

/**
 * Where the browser keeps the keys of the things ticked on the shopping
 * list that Put in pantry has offered, which name what the person bought.
 * Signing out deletes them, as does someone else signing in on the device.
 */
export const PUT_AWAY_OFFERED_KEY = 'feast-planner:put-away-offered'

/**
 * The code of the version of the app before this one, which pages saved
 * under it still need offline. It's the same for everyone, so it stays when
 * someone signs out.
 */
export const PREVIOUS_CODE_CACHE = 'feast-planner-previous-code'

/** Asks the worker to forget what it noted of the personal caches. */
export const FORGET_SAVED = 'forget-saved'

/**
 * Background Sync's tag for sending the shopping list's changes made
 * offline, registered by the app and handled by the worker.
 */
export const SHOPPING_LIST_SYNC = 'shopping-list'

/**
 * The header the worker adds to data it answers with from what it saved, as
 * when the network didn't answer, so the app knows it's offline, and how
 * old what it shows is, by the copy's Date header.
 */
export const SAVED_COPY_HEADER = 'x-feast-saved-copy'

/**
 * What the worker tells the pages once it's sent the shopping list's
 * changes made offline, as Background Sync had it, with how many were sent
 * and how many couldn't be applied.
 */
export const SHOPPING_LIST_SENT = 'shopping-list-sent'

/** What's said when something that needs the internet is tried offline. */
export const OFFLINE_MESSAGE =
  'You’re offline. Try again once you’re connected.'

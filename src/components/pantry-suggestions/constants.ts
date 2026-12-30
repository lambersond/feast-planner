/**
 * The most things a recipe can be missing and still be suggested: once
 * something's missing it's a shop either way, but not a long one.
 */
export const MAX_MISSING = 3

/**
 * The id of What you can make's heading on the pantry page, which Add a
 * dish's link to it goes to, as /pantry#what-you-can-make.
 */
export const WHAT_YOU_CAN_MAKE = 'what-you-can-make'

/** What's said while recipes are counted against the pantry. */
export const CHECKING_PANTRY = 'Checking your pantry'

/** What's said when recipes can't be counted for want of a connection. */
export const PANTRY_OFFLINE =
  'You’re offline. Connect to see what your pantry can make.'

/** The note that the oldest recipes weren't counted, as past a limit. */
export const OLDEST_NOT_CHECKED = 'Your oldest recipes weren’t checked.'

/** The note, always last of those on what isn't counted, on what never is. */
export const SERVING_NOT_COUNTED =
  'Things for serving and water aren’t counted.'

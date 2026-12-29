/**
 * The name the rows' Used up buttons carry, so where focus goes after one's
 * taken out can find the next.
 */
export const USED_UP_NAME = 'used-up'

/**
 * The name the Check these card's Still have buttons carry, so where focus
 * goes after one's answered can find the next.
 */
export const STILL_HAVE_NAME = 'still-have'

/**
 * The media query for screens wide enough for the pantry and What you can
 * make side by side, from Tailwind's lg breakpoint up, where `lg:` styles
 * apply. Narrower, they're two tabs.
 */
export const PANTRY_COLUMNS = '(min-width: 64rem)'

/** The pantry page's two tabs on a phone, in order. */
export const PANTRY_TABS = ['pantry', 'make'] as const

/** The most recipes Use soon shows for each thing soon to expire. */
export const SOON_RECIPES = 2

/**
 * The name the Have it buttons carry, so where focus goes after one's
 * added can find the next.
 */
export const HAVE_IT_NAME = 'have-it'

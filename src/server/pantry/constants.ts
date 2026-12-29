/**
 * Words that say a recipe's line is optional, in its amount, its name or
 * the heading of its section: garnish and what it's served with, which the
 * dish can be made without. "To taste" and "as needed" aren't among them,
 * as salt to taste is still salt.
 */
export const OPTIONAL_WORDS = [
  'optional',
  'if desired',
  'as desired',
  'for serving',
  'to serve',
  'for garnish',
  'for the garnish',
  'to garnish',
  'for garnishing',
  'for topping',
] as const

/**
 * Words after which a line's words are about more of it than the recipe
 * needs, as in "Parmesan, plus more for serving", so they don't make the
 * line optional: the recipe still needs the Parmesan.
 */
export const EXTRA_WORDS = ['plus more', 'plus extra'] as const

/** Section headings that say their lines are optional on their own. */
export const OPTIONAL_HEADINGS = ['garnish', 'garnishes', 'toppings'] as const

/** The keys of what's never bought, as water from the tap. */
export const NEVER_BOUGHT = new Set([
  'water',
  'warm water',
  'lukewarm water',
  'hot water',
  'cold water',
  'cool water',
  'ice cold water',
  'room temperature water',
  'boiling water',
  'tap water',
  'filtered water',
  'ice water',
  'ice',
  'ice cube',
])

/**
 * The most recipes read to count against a pantry, the newest first: one
 * more is read, to tell when some were left out.
 */
export const RECIPES_READ = 500

/**
 * The most ingredient lines of those recipes read, the newest recipe's
 * first: one more is read, to tell when some were left out.
 */
export const LINES_READ = 5000

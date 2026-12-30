import { SWAP_IDEA_LIMITS } from '@/constants'

// Edge to edge on phones, beside the title on larger screens. It grows on
// phones to fit what's in it, such as a long reason a photo wasn't added
export const PHOTO_FRAME =
  'relative -mx-4 grid min-h-46 place-items-center overflow-hidden bg-card text-text-tertiary outline-none sm:-mx-6 md:mx-0 md:aspect-4/3 md:max-w-110 md:flex-[1_1_22rem] md:rounded-[1.75rem] md:shadow-card'

export const PHOTO_SIZES = '(min-width: 768px) 440px, 100vw'

// On phones the tabs name each part, so the headings are for screen readers.
// Paper has no tabs, so a printout shows them whatever its width
export const PART_HEADING =
  'font-display text-[1.75rem] max-md:sr-only print:not-sr-only'

// A recipe's whole page, under the app bar
export const RECIPE_PAGE =
  'flex w-full max-w-6xl flex-col gap-8 pt-4 md:gap-14 md:pt-8'

/** What the Your swaps panel under a recipe's ingredients says. */
export const YOUR_SWAPS = {
  heading: 'Your swaps',
  // Before any are kept, and once some are, by whose they are
  none: {
    own: 'Keep what you use in place of an ingredient. Only you see them.',
    household:
      'Keep what you use in place of an ingredient. Only your household sees them.',
  },
  some: {
    own: 'Only you see these.',
    household: 'Only your household sees these.',
  },
  // Whether the pantry counts them, by whether the recipe is in the library
  counted: 'When your pantry has a swap, it counts as having the ingredient.',
  notCounted: 'Your pantry doesn’t count swaps on recipes that aren’t yours.',
  // For whoever can edit the recipe, who can offer swaps on it too
  editors:
    'To offer a swap to everyone who sees this recipe, edit it and choose Add a swap on the ingredient.',
  hint: 'Write what you use instead, just the food, like “ground turkey”. Leave a box empty for none.',
  add: 'Add your swaps',
  change: 'Change your swaps',
} as const

/** What the Swap ideas panel under Your swaps says. */
export const SWAP_IDEAS = {
  heading: 'Swap ideas',
  intro: 'Ideas from AI. Keep one as your swap for that ingredient.',
  for: 'For',
  whole: 'The whole recipe',
  // Only the first lines are sent to AI
  firstLines: `Ideas cover the first ${SWAP_IDEA_LIMITS.lines} ingredients.`,
  // Above the list, for a line that gives no need the pantry counts, or two
  cantKeep:
    'These can’t be kept as your swap: your pantry doesn’t count this line on its own.',
  keep: 'Keep',
  keepInstead: 'Keep instead',
  // After a ✓ in the success color, which is too light for the words
  kept: 'Kept as your swap',
} as const

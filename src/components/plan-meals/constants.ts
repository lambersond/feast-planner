import type { PantryStrength } from './types'

// Imported recipes bring lots of tags; the most used show at first, A to Z
export const TAGS_SHOWN = 12

/**
 * What each stop of the pantry slider is called, under it; what's said
 * under the slider at it; and how the summary on phones leads with it, as
 * "Pantry: some, tagged soup". Not at all adds nothing to the summary.
 */
export const PANTRY_STOPS: Record<
  PantryStrength,
  { name: string; help: string; summary?: string }
> = {
  'not-at-all': { name: 'Not at all', help: 'Picks ignore your pantry.' },
  'a-little': {
    name: 'A little',
    help: 'Recipes that use your pantry come up a bit more often.',
    summary: 'Pantry: a little',
  },
  some: {
    name: 'Some',
    help: 'Recipes that use more of your pantry come up more often. Any recipe can still be picked.',
    summary: 'Pantry: some',
  },
  'a-lot': {
    name: 'A lot',
    help: 'Recipes that use your pantry come up much more often. Any recipe can still be picked.',
    summary: 'Pantry: a lot',
  },
}

// How much likelier a recipe with everything at home is than one with
// nothing, less one, at each stop: 2x, 4x and 10x, a nudge to a strong pull
// that still never rules a recipe out
export const PANTRY_FACTORS: Record<PantryStrength, number> = {
  'not-at-all': 0,
  'a-little': 1,
  some: 3,
  'a-lot': 9,
}

/** What's said under the pantry slider while the pantry has nothing to count. */
export const PANTRY_EMPTY =
  'Add what you have at home to your pantry to use this.'

/** What's said when the pantry couldn't be checked, so picks go on without it. */
export const PANTRY_UNCHECKED =
  'Your pantry couldn’t be checked, so picks aren’t sorted by it.'

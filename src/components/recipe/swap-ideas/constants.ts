import type { SwapGoal } from './types'
import type { SwapIdea } from '@/schemas/types'

/** What makes a swap idea healthier, in the app's words. */
export const REASON_WORDS: Record<NonNullable<SwapIdea['reason']>, string> = {
  'less-saturated-fat': 'Less saturated fat',
  'less-added-sugar': 'Less added sugar',
  'less-salt': 'Less salt',
  'more-fiber': 'More fiber',
  'more-vegetables': 'More vegetables',
  'whole-grain': 'Whole grain',
}

/** How much of a swap idea to use, in the app's words. */
export const HOW_WORDS: Record<NonNullable<SwapIdea['how']>, string> = {
  'same-amount': 'Use the same amount.',
  'a-little-less': 'Use a little less.',
  'a-little-more': 'Use a little more.',
}

/** The buttons that ask for swap ideas, by what they ask for. */
export const GOAL_LABELS: Record<SwapGoal, string> = {
  healthier: 'Healthier',
  other: 'Other options',
}

/** Under every list of swap ideas. */
export const AI_NOTE =
  'These ideas come from AI and can be wrong. Check labels if anyone you cook for has an allergy.'

/** What's said while swap ideas are asked for. */
export const ASKING = 'Finding swap ideas…'

/** What's said when AI has no swap ideas, for the whole recipe or one line. */
export const NONE_FOR_RECIPE = 'No swap ideas for this recipe.'
export const NONE_FOR_LINE = 'No swap ideas for this ingredient.'

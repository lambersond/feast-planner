import { MAX_MISSING } from '@/components/pantry-suggestions/constants'
import type { PantryChoiceOn, PantryFilter } from './types'

// Imported recipes bring lots of tags; the most used show at first, A to Z
export const TAGS_SHOWN = 12

/** What each pantry choice is called, beside its radio. */
export const PANTRY_LABELS: Record<PantryFilter, string> = {
  any: 'Any recipe',
  'some-at-home': 'At least one thing at home',
  'few-missing': `Missing up to ${MAX_MISSING} things`,
  'all-at-home': 'Everything at home',
}

/**
 * How the summary on phones says a pantry choice, ahead of the tags, as
 * "Everything at home, tagged soup". Any recipe adds nothing.
 */
export const PANTRY_SUMMARY: Record<PantryChoiceOn, string> = {
  'some-at-home': 'At least one thing at home',
  'few-missing': `Missing up to ${MAX_MISSING} things from your pantry`,
  'all-at-home': 'Everything at home',
}

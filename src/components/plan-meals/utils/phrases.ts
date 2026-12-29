import { PANTRY_SUMMARY } from '../constants'
import { listOf } from '@/utils/list-of'
import {
  dayLabel,
  daysBetween,
  mealCount,
  SLOT_LABELS,
  toDateKey,
} from '@/utils/meal-schedule'
import type { MealPlanSettings, PantryChoiceOn, PantryFilter } from '../types'

const PLURALS: Record<string, string> = { lunch: 'lunches' }

// What's said when a pantry choice leaves no recipe, with no tags chosen
const NONE_AT_HOME: Record<PantryChoiceOn, string> = {
  'some-at-home': 'None of your recipes use what’s in your pantry yet',
  'few-missing': 'None of your recipes use what’s in your pantry yet',
  'all-at-home': 'None of your recipes have everything at home',
}

function recipeCount(count: number) {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`
}

/**
 * How many recipes picking chooses from, such as "3 of 12 recipes match",
 * with the tags chosen or skipped, when `tagged`, and the `pantry` choice;
 * or, when none do, which filter left none.
 */
export function matchSummary(
  matches: number,
  total: number,
  { tagged, pantry }: { tagged: boolean; pantry: PantryFilter },
) {
  if (!tagged && pantry === 'any')
    return `Picking from all ${recipeCount(total)}`
  if (matches > 0) {
    return `${matches} of ${recipeCount(total)} ${matches === 1 ? 'matches' : 'match'}`
  }
  if (pantry === 'any') return 'No recipes match these tags'
  if (tagged) return 'No recipes match these filters'
  return NONE_AT_HOME[pantry]
}

/**
 * What's said once the picks hold every recipe that matches and there's
 * still room: to loosen the filters, the tags, or to add recipes; or just
 * that, when the rest can be picked from other recipes, `canPickRest`.
 */
export function ranOutPhrase(
  tagged: boolean,
  pantry: PantryFilter,
  canPickRest: boolean,
) {
  if (canPickRest) return 'That’s every recipe that matches.'
  if (pantry !== 'any') {
    return 'That’s every recipe that matches. Loosen the filters or add recipes to fill the rest.'
  }
  if (tagged) {
    return 'That’s every recipe that matches. Loosen the tag filters or add recipes to fill the rest.'
  }
  return 'That’s every recipe you have. Add more to fill the rest.'
}

// Such as "Today, Oct 12 to Fri, Oct 16"
export function dateRange(dates: string[], now: Date) {
  const sorted = dates.toSorted((a, b) => a.localeCompare(b))
  const [first] = sorted
  const last = sorted.at(-1) ?? first
  return first === last
    ? dayLabel(first, now)
    : `${dayLabel(first, now)} to ${dayLabel(last, now)}`
}

// Such as "5 dinners", or "7 meals for lunch and dinner"
export function mealsPhrase({
  count,
  slots,
}: Pick<MealPlanSettings, 'count' | 'slots'>) {
  if (slots.length > 1) {
    return `${mealCount(count)} for ${listOf(slots.map(slot => SLOT_LABELS[slot].toLowerCase()))}`
  }
  const [slot] = slots
  const plural = PLURALS[slot] ?? `${slot}s`
  return `${count} ${count === 1 ? slot : plural}`
}

// Such as "from today", or "from Sat, Oct 17"
export function fromPhrase(start: string, now: Date) {
  const days = daysBetween(toDateKey(now), start)
  if (days === 0) return 'from today'
  if (days === 1) return 'from tomorrow'
  return `from ${dayLabel(start, now)}`
}

// Such as "Tagged dinner, skipping fish", led by the pantry choice, as
// "Everything at home, tagged dinner"
export function filtersPhrase(
  tags: string[],
  exclude: string[],
  match: MealPlanSettings['match'],
  pantry: PantryFilter,
) {
  const parts = [
    pantry !== 'any' && PANTRY_SUMMARY[pantry],
    tags.length > 0 &&
      `tagged ${listOf(tags, match === 'all' ? 'conjunction' : 'disjunction')}`,
    exclude.length > 0 && `skipping ${listOf(exclude)}`,
  ].filter(Boolean)
  if (parts.length === 0) return 'From all your recipes'
  const phrase = parts.join(', ')
  return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}

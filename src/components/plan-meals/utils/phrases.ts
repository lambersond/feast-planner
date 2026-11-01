import { listOf } from '@/utils/list-of'
import {
  dayLabel,
  daysBetween,
  mealCount,
  SLOT_LABELS,
  toDateKey,
} from '@/utils/meal-schedule'
import type { MealPlanSettings } from '../types'

const PLURALS: Record<string, string> = { lunch: 'lunches' }

function recipeCount(count: number) {
  return `${count} ${count === 1 ? 'recipe' : 'recipes'}`
}

/** How many recipes picking chooses from, such as "3 of 12 recipes match". */
export function matchSummary(
  matches: number,
  total: number,
  filtered: boolean,
) {
  if (!filtered) return `Picking from all ${recipeCount(total)}`
  if (matches === 0) return 'No recipes match these tags'
  return `${matches} of ${recipeCount(total)} ${matches === 1 ? 'matches' : 'match'}`
}

// Such as "Today, Oct 12 to Fri, Oct 16"
export function dateRange(dates: string[], now: Date) {
  const sorted = dates.toSorted()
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
  return `${count} ${count === 1 ? slot : (PLURALS[slot] ?? `${slot}s`)}`
}

// Such as "from today", or "from Sat, Oct 17"
export function fromPhrase(start: string, now: Date) {
  const days = daysBetween(toDateKey(now), start)
  if (days === 0) return 'from today'
  if (days === 1) return 'from tomorrow'
  return `from ${dayLabel(start, now)}`
}

// Such as "Tagged dinner, skipping fish"
export function tagsPhrase(
  tags: string[],
  exclude: string[],
  match: MealPlanSettings['match'],
) {
  const parts = [
    tags.length > 0 &&
      `tagged ${listOf(tags, match === 'all' ? 'conjunction' : 'disjunction')}`,
    exclude.length > 0 && `skipping ${listOf(exclude)}`,
  ].filter(Boolean)
  if (parts.length === 0) return 'From all your recipes'
  const phrase = parts.join(', ')
  return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}

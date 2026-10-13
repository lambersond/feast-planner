import { Button } from '@/components/common'
import {
  SLOT_LABELS,
  daysBetween,
  dayLabel,
  toDateKey,
} from '@/utils/meal-schedule'
import type { MealPlanSettings } from '@/hooks/use-meal-plan'

const PLURALS: Record<string, string> = { lunch: 'lunches' }

const listOf = (words: string[], type: Intl.ListFormatType = 'conjunction') =>
  new Intl.ListFormat('en-US', { type }).format(words)

// Such as "5 dinners", or "7 meals for lunch and dinner"
function mealsPhrase({
  count,
  slots,
}: Pick<MealPlanSettings, 'count' | 'slots'>) {
  if (slots.length > 1) {
    const meals = `${count} ${count === 1 ? 'meal' : 'meals'}`
    return `${meals} for ${listOf(slots.map(slot => SLOT_LABELS[slot].toLowerCase()))}`
  }
  const [slot] = slots
  return `${count} ${count === 1 ? slot : (PLURALS[slot] ?? `${slot}s`)}`
}

// Such as "from today", or "from Sat, Oct 17"
function fromPhrase(start: string, now: Date) {
  const days = daysBetween(toDateKey(now), start)
  if (days === 0) return 'from today'
  if (days === 1) return 'from tomorrow'
  return `from ${dayLabel(start, now)}`
}

// Such as "Tagged dinner, skipping fish"
function tagsPhrase(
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

type PlanSummaryProps = {
  plan: MealPlanSettings
  /** The chosen and skipped tags that still exist on a recipe. */
  tags: string[]
  exclude: string[]
  start: string
  now: Date
  /** Whether the settings show. */
  expanded: boolean
  /** The id of the settings it shows and hides. */
  controls: string
  onToggle: VoidFunction
}

/**
 * On phones, what the planner will pick in a line or two, such as "5
 * dinners from Sat, Oct 17", with a button that shows the settings to
 * change it. Larger screens always show the settings, so it's hidden there.
 */
export function PlanSummary({
  plan,
  tags,
  exclude,
  start,
  now,
  expanded,
  controls,
  onToggle,
}: Readonly<PlanSummaryProps>) {
  return (
    <div className='-mt-2 flex items-start justify-between gap-3 lg:hidden'>
      {expanded ? (
        <span />
      ) : (
        <div className='min-w-0'>
          <p className='font-display text-xl leading-snug'>
            {`${mealsPhrase(plan)} ${fromPhrase(start, now)}`}
          </p>
          <p className='text-sm text-text-secondary'>
            {tagsPhrase(tags, exclude, plan.match)}
          </p>
        </div>
      )}
      <Button
        variant='ghost'
        aria-expanded={expanded}
        aria-controls={controls}
        onClick={onToggle}
        className='-mr-2 shrink-0'
      >
        {expanded ? 'Done' : 'Change'}
      </Button>
    </div>
  )
}

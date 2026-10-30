import { useId } from 'react'
import { Check } from 'lucide-react'
import Link from 'next/link'
import { Sides } from './sides'
import { mealKey } from './types'
import { Button } from '@/components/common'
import {
  type MealGroup,
  mealName,
  recentDayName,
  shortDate,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

/** What's being done to a meal the card asks about, by `mealKey`. */
export type MarkingMeals = ReadonlyMap<string, 'cooked' | 'skipped'>

/** Each meal's Cooked and Didn’t cook buttons, which carry the meal's key. */
export const MARK_BUTTONS = {
  cooked: 'button[data-cooked]',
  skipped: 'button[data-skipped]',
}

type MealsToMarkProps = {
  /** The meals to ask about, the latest first. */
  groups: MealGroup<UpcomingMeal>[]
  now: Date
  marking: MarkingMeals
  /** Marks every dish of the meal cooked. */
  onCooked: (group: MealGroup<UpcomingMeal>) => void
  /** Takes every dish of the meal off the plan. */
  onSkipped: (group: MealGroup<UpcomingMeal>) => void
}

/**
 * The meals of the days just gone that nobody marked cooked, asking whether
 * they were: each can be marked cooked, or taken off the plan.
 */
export function MealsToMark({
  groups,
  now,
  marking,
  onCooked,
  onSkipped,
}: Readonly<MealsToMarkProps>) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-1 rounded-2xl border border-border-light bg-card px-4 pt-4 pb-1 sm:px-5'
    >
      <h2 id={headingId} className='font-display text-xl'>
        Did you cook these?
      </h2>
      <ul className='divide-y divide-border-light'>
        {groups.map(group => {
          const key = mealKey(group)
          const name = mealName(group, now)
          const doing = marking.get(key)
          const [main, ...sides] = group.meals
          return (
            <li
              key={key}
              className='flex flex-wrap items-center gap-x-4 gap-y-2 py-3'
            >
              <div className='min-w-0 flex-[1_1_14rem]'>
                <p className='flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-text-secondary'>
                  <span className='text-text-primary'>
                    {recentDayName(group.date, now)}
                  </span>
                  <span className='text-xs font-medium'>
                    {shortDate(group.date)}
                  </span>
                  <span>{SLOT_LABELS[group.slot]}</span>
                </p>
                <Link
                  href={`/recipes/${main.recipe.id}`}
                  className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline'
                >
                  {main.recipe.title}
                </Link>
                <Sides sides={sides} className='text-sm text-text-secondary' />
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button
                  icon={Check}
                  loading={doing === 'cooked'}
                  disabled={doing !== undefined}
                  data-cooked={key}
                  aria-label={`Cooked: ${name}`}
                  onClick={() => onCooked(group)}
                >
                  Cooked
                </Button>
                <Button
                  variant='ghost'
                  loading={doing === 'skipped'}
                  disabled={doing !== undefined}
                  data-skipped={key}
                  aria-label={`Didn’t cook ${name}`}
                  onClick={() => onSkipped(group)}
                >
                  Didn’t cook
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

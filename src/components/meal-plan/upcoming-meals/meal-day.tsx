import { useId } from 'react'
import clsx from 'clsx'
import Link from 'next/link'
import { MealActionsMenu } from './meal-actions-menu'
import { Sides } from './sides'
import { type AddDish, type CookMeal, mealKey, type RemoveMeal } from './types'
import {
  type DayGroup,
  dayName,
  isMealOver,
  type MealTime,
  mealWhen,
  shortDate,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

type MealDayProps = {
  day: DayGroup<UpcomingMeal>
  now: Date
  /** The meal that's up next, when it's on this day. */
  next?: MealTime
  /** Meals being taken off the plan right now. */
  removing: ReadonlySet<number>
  /** Meals being marked cooked right now, by `mealKey`. */
  cooking: ReadonlySet<string>
  onRemove: RemoveMeal
  onCook: CookMeal
  onAddDish: AddDish
}

/**
 * One day of the plan, as a row of the agenda: the day, then each meal with
 * its More menu. Meals already over are dimmed.
 */
export function MealDay({
  day,
  now,
  next,
  removing,
  cooking,
  onRemove,
  onCook,
  onAddDish,
}: Readonly<MealDayProps>) {
  const headingId = useId()

  return (
    <li className='border-b border-border-light'>
      <section
        aria-labelledby={headingId}
        className='flex flex-col gap-1 py-3 sm:flex-row sm:gap-6 sm:py-4'
      >
        <h3
          id={headingId}
          className='flex items-baseline gap-2 sm:w-42 sm:shrink-0 sm:flex-col sm:gap-0 sm:pt-2.5'
        >
          <span className='text-lg font-bold text-text-primary'>
            {dayName(day.date, now)}
          </span>{' '}
          <span className='text-sm font-medium text-text-secondary'>
            {shortDate(day.date)}
          </span>
        </h3>
        <ul className='flex min-w-0 flex-1 flex-col'>
          {day.slots.map(group => {
            const isNext = next?.slot === group.slot && next.date === group.date
            const over = isMealOver(group, now)
            const key = mealKey(group)
            const [main, ...sides] = group.meals
            const busy =
              cooking.has(key) ||
              group.meals.some(meal => removing.has(meal.id))
            return (
              <li
                key={group.slot}
                className={clsx(
                  'flex min-h-15 items-center gap-3 transition-opacity sm:gap-4',
                  (over || busy) && 'opacity-60',
                )}
              >
                <div className='flex min-w-0 flex-1 flex-col py-1.5 sm:flex-row sm:items-center sm:gap-4'>
                  <p className='flex items-center gap-2 text-sm font-semibold text-text-secondary sm:w-24 sm:shrink-0 sm:flex-col sm:items-start sm:gap-1'>
                    {SLOT_LABELS[group.slot]}
                    {isNext && (
                      <span className='rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary'>
                        Up next
                      </span>
                    )}
                  </p>
                  <div className='min-w-0'>
                    <Link
                      href={`/recipes/${main.recipe.id}`}
                      className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline sm:text-xl'
                    >
                      {main.recipe.title}
                    </Link>
                    <Sides
                      sides={sides}
                      className='text-sm text-text-secondary sm:text-base'
                    />
                  </div>
                </div>
                <MealActionsMenu
                  group={group}
                  when={mealWhen(group, now)}
                  over={over}
                  cooking={cooking.has(key)}
                  removing={removing}
                  onCook={onCook}
                  onAddDish={onAddDish}
                  onRemove={onRemove}
                />
              </li>
            )
          })}
        </ul>
      </section>
    </li>
  )
}

import { useId } from 'react'
import { isSameMeal } from '../utils/meals'
import { AgendaMeal } from './agenda-meal'
import { dayName, shortDate } from '@/utils/meal-schedule'
import type { MealDayProps } from './types'

/**
 * One day of the plan, as a row of the agenda: the day, then each meal with
 * its More menu. Meals already over are dimmed.
 */
export function MealDay({
  day,
  now,
  next,
  ...actions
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
          {day.slots.map(group => (
            <AgendaMeal
              {...actions}
              key={group.slot}
              group={group}
              now={now}
              isNext={isSameMeal(next, group)}
            />
          ))}
        </ul>
      </section>
    </li>
  )
}

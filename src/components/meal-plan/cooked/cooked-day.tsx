import { useId } from 'react'
import { caloriesLabel } from '../utils/calories'
import { DishRow } from './dish-row'
import { cookedDay, mealsOfDay } from './utils'
import { SLOT_LABELS } from '@/utils/meal-schedule'
import type { CookedDayProps } from './types'

/** A day's cooked meals, the latest first, with the day's calories. */
export function CookedDay({
  date,
  dishes,
  now,
  onPlan,
}: Readonly<CookedDayProps>) {
  const headingId = useId()
  const calories = caloriesLabel(dishes)
  const meals = mealsOfDay(dishes)

  return (
    <li>
      <section aria-labelledby={headingId} className='flex flex-col gap-2'>
        <div className='flex items-baseline justify-between gap-2'>
          <h2
            id={headingId}
            className='text-sm font-semibold text-text-primary'
          >
            {cookedDay(date, now)}
          </h2>
          {calories && (
            <p
              title='One serving of each dish'
              className='text-xs text-text-secondary'
            >
              {calories}
            </p>
          )}
        </div>
        <div className='divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-card'>
          {meals.map(({ slot, dishes: meal }) => (
            <div key={slot} className='py-1'>
              <p className='px-3 pt-1 text-sm font-semibold text-text-secondary'>
                {SLOT_LABELS[slot]}
              </p>
              <ul>
                {meal.map(dish => (
                  <DishRow key={dish.id} dish={dish} onPlan={onPlan} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </li>
  )
}

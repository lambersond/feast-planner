import { useId } from 'react'
import { isSameMeal, type WeekViewProps } from './types'
import { isOpen, WeekCell } from './week-cell'
import { MEAL_SLOTS } from '@/constants'
import { caloriesLabel } from '@/utils/calories'
import { dayName, shortDate } from '@/utils/meal-schedule'

type WeekDayMealsProps = Pick<WeekViewProps, 'now' | 'next' | 'onAddDish'> & {
  date: string
  meals: ReturnType<WeekViewProps['mealsOn']>
}

/**
 * One day of the week, meal by meal: each meal with anything planned, or
 * still to come. Meals over with nothing planned are left out.
 */
export function WeekDayMeals({
  date,
  meals,
  now,
  next,
  onAddDish,
}: Readonly<WeekDayMealsProps>) {
  const headingId = useId()
  const calories = meals && caloriesLabel(meals)
  const slots = (meals ? MEAL_SLOTS : []).flatMap(slot => {
    const time = { date, slot }
    const dishes = meals?.filter(meal => meal.slot === slot) ?? []
    return dishes.length > 0 || isOpen(time, dishes, now)
      ? [{ time, dishes }]
      : []
  })

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-2.5'>
      <div className='flex items-baseline justify-between gap-2'>
        <h2 id={headingId} className='font-display text-2xl'>
          {`${dayName(date, now)}, ${shortDate(date)}`}
        </h2>
        {calories && (
          <p
            title='One serving of each dish'
            className='text-sm text-text-secondary'
          >
            {calories}
          </p>
        )}
      </div>
      {meals === undefined && (
        <p className='py-6 text-text-secondary'>Loading…</p>
      )}
      {meals && slots.length === 0 && (
        <p className='py-6 text-text-secondary'>
          Nothing was planned for this day.
        </p>
      )}
      {slots.map(({ time, dishes }) => (
        <WeekCell
          key={time.slot}
          variant='day'
          time={time}
          dishes={dishes}
          now={now}
          isNext={isSameMeal(next, time)}
          onAddDish={onAddDish}
        />
      ))}
    </section>
  )
}

import { useId } from 'react'
import clsx from 'clsx'
import { Check, Plus } from 'lucide-react'
import Link from 'next/link'
import { MEAL_SLOTS } from '@/constants'
import { caloriesLabel } from '@/utils/calories'
import {
  fromDateKey,
  isMealOver,
  type MealTime,
  mealWhen,
  shortDate,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

type DayMealsProps = {
  date: string
  meals: UpcomingMeal[]
  now: Date
  onAddDish: (time: MealTime) => void
}

// Each meal of the day with anything planned, or still to come
function DayMeals({ date, meals, now, onAddDish }: Readonly<DayMealsProps>) {
  const slots = MEAL_SLOTS.flatMap(slot => {
    const time = { date, slot }
    const dishes = meals.filter(meal => meal.slot === slot)
    const cooked = dishes.some(dish => dish.cookedOn)
    // A meal that's over or cooked is done with
    const open = !isMealOver(time, now) && !cooked
    return dishes.length > 0 || open ? [{ time, dishes, open }] : []
  })

  if (slots.length === 0) {
    return <p className='text-xs text-text-tertiary'>Nothing planned</p>
  }

  return (
    <ul className='flex flex-col gap-3'>
      {slots.map(({ time, dishes, open }) => (
        <li key={time.slot}>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-[10px] font-semibold tracking-widest text-text-secondary uppercase'>
              {SLOT_LABELS[time.slot]}
            </p>
            {open && (
              <button
                type='button'
                aria-label={`Add a dish to ${mealWhen(time, now)}`}
                onClick={() => onAddDish(time)}
                className='inline-flex items-center gap-0.5 rounded-md text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary'
              >
                <Plus aria-hidden className='size-3.5' />
                Add
              </button>
            )}
          </div>
          {dishes.length > 0 && (
            <ul className='mt-1 flex flex-col gap-1'>
              {dishes.map(dish => (
                <li key={dish.id} className='flex items-start gap-1 text-sm'>
                  {dish.cookedOn && (
                    <>
                      <Check
                        aria-hidden
                        className='mt-0.5 size-3.5 shrink-0 text-success'
                      />
                      <span className='sr-only'>Cooked:</span>
                    </>
                  )}
                  <Link
                    href={`/recipes/${dish.recipe.id}`}
                    className={clsx(
                      'line-clamp-2 min-w-0 hover:underline',
                      dish.cookedOn || !open
                        ? 'text-text-secondary'
                        : 'font-medium text-text-primary',
                    )}
                  >
                    {dish.recipe.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

type WeekDayProps = {
  date: string
  /** The day's meals, or undefined while they load. */
  meals?: UpcomingMeal[]
  isToday: boolean
  now: Date
  onAddDish: (time: MealTime) => void
}

/**
 * One day of the week, meal by meal: what's planned, and what was cooked.
 * Meals still to come can have a dish added.
 */
export function WeekDay({
  date,
  meals,
  isToday,
  now,
  onAddDish,
}: Readonly<WeekDayProps>) {
  const headingId = useId()
  const calories = meals && caloriesLabel(meals)

  return (
    <li className='flex'>
      <section
        aria-labelledby={headingId}
        className={clsx(
          'flex w-full flex-col gap-3 rounded-xl border bg-card p-3 shadow-card',
          isToday ? 'border-primary/60' : 'border-border-light',
        )}
      >
        <h2
          id={headingId}
          className='flex items-baseline justify-between gap-2 lg:flex-col lg:gap-0'
        >
          <span
            className={clsx(
              'text-sm font-bold',
              isToday ? 'text-primary' : 'text-text-primary',
            )}
          >
            {isToday ? 'Today' : weekday.format(fromDateKey(date))}
          </span>
          <span className='text-xs text-text-secondary'>{shortDate(date)}</span>
        </h2>
        {calories && (
          <p
            title='One serving of each dish'
            className='-mt-2 text-xs text-text-secondary'
          >
            {calories}
          </p>
        )}
        {meals === undefined ? (
          <p className='text-xs text-text-tertiary'>Loading…</p>
        ) : (
          <DayMeals date={date} meals={meals} now={now} onAddDish={onAddDish} />
        )}
      </section>
    </li>
  )
}

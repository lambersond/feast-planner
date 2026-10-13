import { useState } from 'react'
import clsx from 'clsx'
import { WeekDayMeals } from './week-day-meals'
import { MEAL_SLOTS } from '@/constants'
import { dayName, fromDateKey, shortDate } from '@/utils/meal-schedule'
import type { WeekViewProps } from './types'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

const mealCount = (count: number) =>
  `${count} ${count === 1 ? 'meal' : 'meals'}`

/**
 * On phones, the week as a row of seven day buttons, with a dot for each
 * meal planned, above the chosen day's meals. It opens on today when today
 * is in the week, otherwise on the first day.
 */
export function WeekDayStrip({
  days,
  mealsOn,
  today,
  now,
  next,
  onAddDish,
}: Readonly<WeekViewProps>) {
  const [chosen, setChosen] = useState(() =>
    days.includes(today) ? today : days[0],
  )

  return (
    <div className='flex flex-col gap-4'>
      <div role='group' aria-label='Days' className='grid grid-cols-7 gap-1'>
        {days.map(date => {
          const meals = mealsOn(date) ?? []
          const planned = MEAL_SLOTS.filter(slot =>
            meals.some(meal => meal.slot === slot),
          ).length
          const pressed = date === chosen
          const isToday = date === today
          return (
            <button
              key={date}
              type='button'
              aria-pressed={pressed}
              aria-label={`${dayName(date, now)}, ${shortDate(date)}${planned > 0 ? `, ${mealCount(planned)}` : ''}`}
              onClick={() => setChosen(date)}
              className={clsx(
                'flex min-h-18 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                pressed && 'border-transparent bg-primary text-on-primary',
                !pressed && isToday && 'border-primary text-primary',
                !pressed &&
                  !isToday &&
                  'border-border-light text-text-primary hover:bg-hover',
              )}
            >
              <span className='text-xs leading-tight font-semibold'>
                {weekday.format(fromDateKey(date))}
              </span>
              <span className='font-display text-xl leading-tight'>
                {Number(date.slice(8))}
              </span>
              <span aria-hidden className='flex h-1.5 items-center gap-0.5'>
                {Array.from({ length: planned }, (_, index) => (
                  <span
                    key={index}
                    className='size-1.25 rounded-full bg-current opacity-80'
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <WeekDayMeals
        date={chosen}
        meals={mealsOn(chosen)}
        now={now}
        next={next}
        onAddDish={onAddDish}
      />
    </div>
  )
}

import clsx from 'clsx'
import { isSameMeal, type WeekViewProps } from './types'
import { WeekCell } from './week-cell'
import { MEAL_SLOTS } from '@/constants'
import { caloriesLabel } from '@/utils/calories'
import { dayLabel, fromDateKey, SLOT_LABELS } from '@/utils/meal-schedule'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })

// Today's column is tinted, top to bottom
const column = (isToday: boolean) => clsx(isToday && 'bg-card')

/**
 * On larger screens, the week as one grid: a column for each day and a row
 * for each meal, so meals line up across the week, then the calories.
 */
export function WeekGrid({
  days,
  mealsOn,
  today,
  now,
  next,
  onAddDish,
}: Readonly<WeekViewProps>) {
  return (
    <table className='w-full table-fixed border-separate border-spacing-0'>
      <caption className='sr-only'>The week’s meals, day by day</caption>
      <colgroup>
        <col className='w-26' />
        {days.map(date => (
          <col key={date} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <td />
          {days.map(date => (
            <th
              key={date}
              scope='col'
              className={clsx(
                'rounded-t-2xl px-3 pt-3.5 pb-3 text-left align-top font-normal',
                column(date === today),
              )}
            >
              <span className='sr-only'>{dayLabel(date, now)}</span>
              <span aria-hidden className='flex flex-col items-start gap-0.5'>
                {date === today ? (
                  <span className='rounded-full bg-primary px-2.5 text-sm leading-5.5 font-bold text-on-primary'>
                    Today
                  </span>
                ) : (
                  <span className='text-sm leading-5.5 font-semibold text-text-secondary'>
                    {weekday.format(fromDateKey(date))}
                  </span>
                )}
                <span className='font-display text-3xl leading-tight'>
                  {Number(date.slice(8))}
                </span>
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {MEAL_SLOTS.map(slot => (
          <tr key={slot}>
            <th
              scope='row'
              className='border-t border-border-light py-4 pr-2 text-left align-top font-semibold text-text-secondary'
            >
              {SLOT_LABELS[slot]}
            </th>
            {days.map(date => {
              const meals = mealsOn(date)
              const time = { date, slot }
              return (
                <td
                  key={date}
                  className={clsx(
                    'h-28 border-t border-border-light p-3 align-top',
                    column(date === today),
                  )}
                >
                  {meals ? (
                    <WeekCell
                      variant='grid'
                      time={time}
                      dishes={meals.filter(meal => meal.slot === slot)}
                      now={now}
                      isNext={isSameMeal(next, time)}
                      onAddDish={onAddDish}
                    />
                  ) : (
                    <span className='text-sm text-text-tertiary'>Loading…</span>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th
            scope='row'
            className='border-t border-border-light py-3 pr-2 text-left align-top'
          >
            <span className='block font-semibold text-text-secondary'>
              Calories
            </span>
            <span className='block text-sm font-normal text-text-tertiary'>
              a serving each
            </span>
          </th>
          {days.map(date => {
            const meals = mealsOn(date)
            return (
              <td
                key={date}
                className={clsx(
                  'rounded-b-2xl border-t border-border-light p-3 align-top font-semibold tabular-nums',
                  column(date === today),
                )}
              >
                {meals && caloriesLabel(meals)}
              </td>
            )
          })}
        </tr>
      </tfoot>
    </table>
  )
}

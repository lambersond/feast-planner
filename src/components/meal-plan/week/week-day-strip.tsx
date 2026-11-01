import { useState } from 'react'
import { WeekDayButton } from './week-day-button'
import { WeekDayMeals } from './week-day-meals'
import type { WeekViewProps } from './types'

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
  ...actions
}: Readonly<WeekViewProps>) {
  const [chosen, setChosen] = useState(() =>
    days.includes(today) ? today : days[0],
  )

  return (
    <div className='flex flex-col gap-4'>
      <div role='group' aria-label='Days' className='grid grid-cols-7 gap-1'>
        {days.map(date => (
          <WeekDayButton
            key={date}
            date={date}
            meals={mealsOn(date) ?? []}
            now={now}
            pressed={date === chosen}
            isToday={date === today}
            onChoose={setChosen}
          />
        ))}
      </div>
      <WeekDayMeals
        {...actions}
        date={chosen}
        meals={mealsOn(chosen)}
        now={now}
      />
    </div>
  )
}

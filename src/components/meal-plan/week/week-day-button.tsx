import clsx from 'clsx'
import { dayButtonLabel, dayOfMonth, plannedSlots } from './utils'
import { shortWeekday } from '@/utils/meal-schedule'
import type { WeekDayButtonProps } from './types'

/**
 * A day of the week on phones, as a button to show its meals: the day and
 * date, with a dot for each meal planned. Today is outlined.
 */
export function WeekDayButton({
  date,
  meals,
  now,
  pressed,
  isToday,
  onChoose,
}: Readonly<WeekDayButtonProps>) {
  const planned = plannedSlots(meals)

  return (
    <button
      type='button'
      aria-pressed={pressed}
      aria-label={dayButtonLabel(date, planned.length, now)}
      onClick={() => onChoose(date)}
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
        {shortWeekday(date)}
      </span>
      <span className='font-display text-xl leading-tight'>
        {dayOfMonth(date)}
      </span>
      <span aria-hidden className='flex h-1.5 items-center gap-0.5'>
        {planned.map(slot => (
          <span
            key={slot}
            className='size-1.25 rounded-full bg-current opacity-80'
          />
        ))}
      </span>
    </button>
  )
}

import { useId } from 'react'
import { Select } from '@/components/common'
import { dayLabel, SLOT_LABELS } from '@/utils/meal-schedule'
import type { MealTimeFieldsProps } from './types'
import type { MealSlot } from '@/constants'

/** Which meal of which day, as a Day and a Meal to choose. */
export function MealTimeFields({
  time,
  days,
  slots,
  now,
  onChange,
}: Readonly<MealTimeFieldsProps>) {
  const id = useId()

  return (
    <div className='flex flex-wrap gap-3'>
      <Select
        name={`${id}-day`}
        label='Day'
        value={time.date}
        onChange={event => onChange({ date: event.target.value })}
        containerClassName='min-w-0 flex-1'
      >
        {days.map(day => (
          <option key={day} value={day}>
            {dayLabel(day, now)}
          </option>
        ))}
      </Select>
      <Select
        name={`${id}-slot`}
        label='Meal'
        value={time.slot}
        onChange={event => onChange({ slot: event.target.value as MealSlot })}
        containerClassName='w-36'
      >
        {slots.map(meal => (
          <option key={meal} value={meal}>
            {SLOT_LABELS[meal]}
          </option>
        ))}
      </Select>
    </div>
  )
}

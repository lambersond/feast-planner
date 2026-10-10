import { useId } from 'react'
import clsx from 'clsx'
import { Check } from 'lucide-react'
import { Select } from '@/components/common'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { dayLabel, SLOT_LABELS } from '@/utils/meal-schedule'
import type { MealPlanSettings } from '@/hooks/use-meal-plan'

type ScheduleFieldsProps = {
  slots: MealSlot[]
  /** The first day to fill. */
  start: string
  /** The days to choose from. */
  days: string[]
  now: Date
  onChange: (
    changes: Partial<Pick<MealPlanSettings, 'slots' | 'start'>>,
  ) => void
}

/** Which meals of the day the picked meals fill, and from which day on. */
export function ScheduleFields({
  slots,
  start,
  days,
  now,
  onChange,
}: Readonly<ScheduleFieldsProps>) {
  const id = useId()

  const toggleSlot = (slot: MealSlot) => {
    const next = slots.includes(slot)
      ? slots.filter(item => item !== slot)
      : [...slots, slot]
    onChange({ slots: MEAL_SLOTS.filter(item => next.includes(item)) })
  }

  return (
    <div className='flex flex-wrap items-end gap-x-6 gap-y-3'>
      <fieldset>
        <legend className='text-[10px] font-semibold tracking-widest text-text-secondary uppercase'>
          Plan for
        </legend>
        <div className='mt-1 flex flex-wrap gap-1.5'>
          {MEAL_SLOTS.map(slot => {
            const pressed = slots.includes(slot)
            return (
              <button
                key={slot}
                type='button'
                aria-pressed={pressed}
                // There's always at least one meal of the day to fill
                disabled={pressed && slots.length === 1}
                onClick={() => toggleSlot(slot)}
                className={clsx(
                  'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default',
                  pressed
                    ? 'border-primary bg-primary/15 text-text-primary'
                    : 'border-border-light text-text-secondary hover:bg-hover hover:text-text-primary',
                )}
              >
                {pressed && (
                  <Check aria-hidden className='size-3.5 text-primary' />
                )}
                {SLOT_LABELS[slot]}
              </button>
            )
          })}
        </div>
      </fieldset>
      <Select
        name={`${id}-start`}
        label='Starting'
        size='sm'
        value={start}
        onChange={event => onChange({ start: event.target.value })}
        containerClassName='w-44'
      >
        {days.map(day => (
          <option key={day} value={day}>
            {dayLabel(day, now)}
          </option>
        ))}
      </Select>
    </div>
  )
}

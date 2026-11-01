import { useId } from 'react'
import type { Grouping, GroupingChoiceProps } from './types'

const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: 'item', label: 'Item' },
  { value: 'meal', label: 'Meal' },
  { value: 'dish', label: 'Dish' },
]

// How the list is grouped: each item once, A to Z, or by meal or dish
export function GroupingChoice({
  grouping,
  onChange,
}: Readonly<GroupingChoiceProps>) {
  const name = useId()

  return (
    <fieldset className='flex items-center gap-2.5'>
      <legend className='sr-only'>Group by</legend>
      <span aria-hidden className='text-sm text-text-secondary'>
        Group by
      </span>
      <div className='grid flex-1 grid-cols-3 gap-1 rounded-2xl bg-card p-1 sm:max-w-80'>
        {GROUPINGS.map(({ value, label }) => (
          <label key={value} className='cursor-pointer'>
            <input
              type='radio'
              name={name}
              value={value}
              checked={grouping === value}
              onChange={() => onChange(value)}
              className='peer sr-only'
            />
            <span className='flex min-h-10 items-center justify-center rounded-xl font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

import { useId } from 'react'
import { INTERVAL_LABELS } from './constants'
import { SUPPORT_INTERVALS } from '@/constants/support'
import type { IntervalTabsProps } from './types'

/**
 * How often to pay for a tier, each month or each year, as two tabs. Paid
 * yearly, a tier costs ten months' worth, which the Yearly tab says.
 */
export function IntervalTabs({
  interval,
  disabled,
  onChange,
}: Readonly<IntervalTabsProps>) {
  const name = useId()

  return (
    <fieldset className='grid grid-cols-2 border-b border-border-light'>
      <legend className='sr-only'>How often to pay</legend>
      {SUPPORT_INTERVALS.map(value => (
        <label
          key={value}
          className='cursor-pointer has-disabled:cursor-default'
        >
          <input
            type='radio'
            name={name}
            value={value}
            checked={interval === value}
            disabled={disabled}
            onChange={() => onChange(value)}
            className='peer sr-only'
          />
          <span className='flex min-h-14 flex-col items-center justify-center leading-tight font-semibold text-text-secondary transition-colors peer-checked:font-bold peer-checked:text-text-primary peer-checked:shadow-[inset_0_-3px_0_var(--color-primary)] peer-focus-visible:rounded-lg peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-primary peer-enabled:hover:text-text-primary sm:flex-row sm:flex-wrap sm:gap-x-2'>
            {INTERVAL_LABELS[value]}
            {value === 'year' && (
              <span className='text-xs font-semibold text-success sm:text-[0.8125rem]'>
                {' '}
                2 months free
              </span>
            )}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

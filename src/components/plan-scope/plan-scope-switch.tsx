'use client'

import { useId } from 'react'
import { CircularLoader } from '@/components/common'
import type { Household, PlanScopeName } from '@/schemas/household-schema'

const OPTIONS: { value: PlanScopeName; label: string }[] = [
  { value: 'household', label: 'Household' },
  { value: 'me', label: 'Just me' },
]

type PlanScopeSwitchProps = {
  scope: PlanScopeName
  household: Pick<Household, 'displayName'>
  onChange: (scope: PlanScopeName) => void
}

/**
 * Which plan the page shows, the household's or the person's own, for under
 * a page's heading while they're in a household.
 */
export function PlanScopeSwitch({
  scope,
  household,
  onChange,
}: Readonly<PlanScopeSwitchProps>) {
  const name = useId()

  return (
    <fieldset className='flex items-center gap-2.5'>
      <legend className='sr-only'>Plan for</legend>
      <span aria-hidden className='shrink-0 text-sm text-text-secondary'>
        Plan for
      </span>
      <div className='grid flex-1 grid-cols-2 gap-1 rounded-2xl bg-card p-1 sm:max-w-72'>
        {OPTIONS.map(({ value, label }) => (
          <label
            key={value}
            title={value === 'household' ? household.displayName : undefined}
            className='min-w-0 cursor-pointer'
          >
            <input
              type='radio'
              name={name}
              value={value}
              checked={scope === value}
              onChange={() => onChange(value)}
              className='peer sr-only'
            />
            <span className='flex min-h-10 items-center justify-center rounded-xl px-2 font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** In place of a page's plan while the other one loads, keeping the switch. */
export function PlanScopeLoading({
  scope,
}: Readonly<{ scope: PlanScopeName }>) {
  return (
    <div className='py-16'>
      <CircularLoader
        label={
          scope === 'household'
            ? 'Loading the household’s plan'
            : 'Loading your plan'
        }
      />
    </div>
  )
}

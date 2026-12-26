'use client'

import { useId, useState } from 'react'
import { actionKey, priceLabel } from './utils'
import { Button } from '@/components/common'
import {
  PAY_WHAT_YOU_WANT,
  SUPPORT_PRICES,
  SUPPORT_TIERS,
  type SupportInterval,
} from '@/constants/support'
import type { SupportChoicesProps } from './types'

const INTERVALS: { value: SupportInterval; label: string }[] = [
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
]

const HINT = 'text-sm text-text-secondary'

/**
 * The ways to support Feast Planner: a tier, paid monthly or yearly, or a
 * one-time payment of any amount. Choosing one opens Stripe to pay. While
 * one opens, its button says it's waiting, and nothing else can be chosen.
 */
export function SupportChoices({
  opening,
  onChoose,
}: Readonly<SupportChoicesProps>) {
  const name = useId()
  const onceId = useId()
  const [interval, chooseInterval] = useState<SupportInterval>('month')

  return (
    <div className='flex flex-col gap-4'>
      <fieldset className='flex flex-col gap-3'>
        <legend className='mb-3 font-semibold'>Support it at a tier</legend>
        <div className='grid grid-cols-2 gap-1 rounded-2xl bg-page p-1 sm:max-w-64'>
          {INTERVALS.map(({ value, label }) => (
            <label
              key={value}
              className='cursor-pointer has-disabled:cursor-default'
            >
              <input
                type='radio'
                name={name}
                value={value}
                checked={interval === value}
                disabled={opening !== undefined}
                onChange={() => chooseInterval(value)}
                className='peer sr-only'
              />
              <span className='flex min-h-10 items-center justify-center rounded-xl font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
                {label}
              </span>
            </label>
          ))}
        </div>
        <ul className='flex flex-col gap-2'>
          {SUPPORT_TIERS.map(tier => {
            const choice = { kind: 'tier', tier, interval } as const
            return (
              <li
                key={tier}
                className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-light p-3'
              >
                <span>
                  <span className='font-semibold'>
                    {SUPPORT_PRICES[tier].name}
                  </span>{' '}
                  <span className='text-text-secondary'>
                    {priceLabel(tier, interval)}
                  </span>
                </span>
                <Button
                  variant='primary'
                  loading={opening === actionKey(choice)}
                  disabled={opening !== undefined}
                  onClick={() => onChoose(choice)}
                >
                  {`Choose ${SUPPORT_PRICES[tier].name}`}
                </Button>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <div
        role='group'
        aria-labelledby={onceId}
        className='flex flex-col gap-3 border-t border-border-light pt-4'
      >
        <h3 id={onceId} className='font-semibold'>
          Pay what you want
        </h3>
        <p className={HINT}>
          {`A one-time payment of any amount from $${PAY_WHAT_YOU_WANT.minimum}, whenever you like.`}
        </p>
        <Button
          variant='secondary'
          className='self-start'
          loading={opening === 'once'}
          disabled={opening !== undefined}
          onClick={() => onChoose({ kind: 'once' })}
        >
          Pay what you want
        </Button>
      </div>
    </div>
  )
}

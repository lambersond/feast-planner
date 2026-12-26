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
const GROUP = 'flex flex-col gap-3'

/**
 * The ways to support Feast Planner: a tier, paid monthly or yearly, or a
 * one-time payment of the amount the person chooses. Choosing one opens
 * Stripe to pay. While one opens, its button says it's waiting, and
 * nothing else can be chosen.
 */
export function SupportChoices({
  opening,
  onChoose,
}: Readonly<SupportChoicesProps>) {
  const tierHeadingId = useId()
  const onceHeadingId = useId()
  const priceId = useId()
  const name = useId()
  const [interval, chooseInterval] = useState<SupportInterval>('month')
  const busy = opening !== undefined

  return (
    <>
      <div role='group' aria-labelledby={tierHeadingId} className={GROUP}>
        <h3 id={tierHeadingId} className='font-semibold'>
          Support it at a tier
        </h3>
        <fieldset className='grid grid-cols-2 gap-1 rounded-2xl bg-page p-1 sm:max-w-64'>
          <legend className='sr-only'>How often to pay</legend>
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
                disabled={busy}
                onChange={() => chooseInterval(value)}
                className='peer sr-only'
              />
              <span className='flex min-h-10 items-center justify-center rounded-xl font-semibold text-text-secondary transition-colors peer-checked:bg-text-primary peer-checked:font-bold peer-checked:text-page peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary hover:text-text-primary peer-checked:hover:text-page'>
                {label}
              </span>
            </label>
          ))}
        </fieldset>
        <ul className='flex flex-col gap-2'>
          {SUPPORT_TIERS.map(tier => {
            const choice = { kind: 'tier', tier, interval } as const
            const tierName = SUPPORT_PRICES[tier].name
            const tierPriceId = `${priceId}-${tier}`
            return (
              <li
                key={tier}
                className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-light p-3'
              >
                <span>
                  <span className='font-semibold'>{tierName}</span>{' '}
                  <span id={tierPriceId} className='text-text-secondary'>
                    {priceLabel(tier, interval)}
                  </span>
                </span>
                <Button
                  variant='primary'
                  loading={opening === actionKey(choice)}
                  disabled={busy}
                  aria-describedby={tierPriceId}
                  onClick={() => onChoose(choice)}
                >
                  {`Choose ${tierName}`}
                </Button>
              </li>
            )
          })}
        </ul>
      </div>
      <div
        role='group'
        aria-labelledby={onceHeadingId}
        className={`${GROUP} border-t border-border-light pt-4`}
      >
        <h3 id={onceHeadingId} className='font-semibold'>
          Pay what you want
        </h3>
        <p className={HINT}>
          {`A one-time payment of the amount you choose, from $${PAY_WHAT_YOU_WANT.minimum} to $${PAY_WHAT_YOU_WANT.maximum}, whenever you like.`}
        </p>
        <Button
          variant='secondary'
          className='self-start'
          loading={opening === 'once'}
          disabled={busy}
          onClick={() => onChoose({ kind: 'once' })}
        >
          Pay what you want
        </Button>
      </div>
    </>
  )
}

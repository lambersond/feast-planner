import clsx from 'clsx'
import { TierLine } from './tier-line'
import { SUPPORT_TIERS } from '@/constants/support'
import type { TierListProps } from './types'

/**
 * The tiers, for someone who supports Feast Planner at one, which is
 * marked as theirs. They change it at Stripe, from Manage your support.
 */
export function TierList({
  interval,
  yourTier,
  busy,
  onManage,
}: Readonly<TierListProps>) {
  return (
    <>
      <ul aria-label='Tiers' className='flex flex-col gap-1.5'>
        {SUPPORT_TIERS.map(tier => {
          const mine = tier === yourTier
          return (
            <li
              key={tier}
              className={clsx(
                'flex rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5',
                mine ? 'border-primary bg-tertiary' : 'border-transparent',
              )}
            >
              <TierLine
                tier={tier}
                interval={interval}
                aside={
                  mine && (
                    <span className='shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-on-primary'>
                      Your tier
                    </span>
                  )
                }
              />
            </li>
          )
        })}
      </ul>
      <p className='flex flex-wrap items-center justify-center gap-x-1.5 text-center text-sm text-text-secondary sm:text-[0.9375rem]'>
        <span>To change your tier, choose</span>{' '}
        <span className='whitespace-nowrap'>
          <button
            type='button'
            disabled={busy}
            onClick={onManage}
            className='min-h-11 rounded-md font-bold text-primary underline underline-offset-3 hover:not-disabled:text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'
          >
            Manage your support
          </button>
          .
        </span>
      </p>
    </>
  )
}

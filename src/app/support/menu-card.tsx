import { useId, useState } from 'react'
import Image from 'next/image'
import { IntervalTabs } from './interval-tabs'
import { TierChoices } from './tier-choices'
import { TierList } from './tier-list'
import { actionKey, failureOf } from './utils'
import { Alert, CircularLoader } from '@/components/common'
import type { MenuCardProps } from './types'
import type { SupportInterval, SupportTier } from '@/constants/support'

/**
 * The menu of tiers, paid each month or each year: one to choose and pay
 * for at Stripe, or, for a supporter, theirs among them. Why Stripe
 * couldn't be opened for the tier chosen is said at the foot.
 */
export function MenuCard({
  viewer,
  yourTier,
  opening,
  failure,
  onChoose,
  onManage,
}: Readonly<MenuCardProps>) {
  const headingId = useId()
  const [interval, chooseInterval] = useState<SupportInterval>('month')
  const [tier, chooseTier] = useState<SupportTier>('tasty')
  const choice = { kind: 'tier', tier, interval } as const
  const key = actionKey(choice)
  const busy = opening !== undefined
  const error = failureOf(failure, key)

  const tiers = () => {
    if (viewer === 'loading') {
      return <CircularLoader size='sm' label='Loading your support' />
    }
    if (yourTier) {
      return (
        <TierList
          interval={interval}
          yourTier={yourTier}
          busy={busy}
          onManage={onManage}
        />
      )
    }
    return (
      <TierChoices
        interval={interval}
        tier={tier}
        signedIn={viewer === 'signed-in'}
        busy={busy}
        loading={opening === key}
        onTierChange={chooseTier}
        onChoose={() => onChoose(choice)}
      />
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className='rounded-2xl bg-card p-1.5 shadow-card sm:p-2'
    >
      <div className='flex flex-col gap-4 rounded-xl border border-border-light px-3.5 pt-5 pb-4.5 sm:gap-4.5 sm:px-10 sm:py-8'>
        <div className='flex flex-col items-center gap-1.5'>
          <Image
            src='/logo.png'
            alt=''
            width={80}
            height={80}
            className='size-16 sm:size-20'
          />
          <h2
            id={headingId}
            className='font-display text-[1.625rem] leading-tight sm:text-[1.75rem]'
          >
            The menu
          </h2>
          <span aria-hidden='true' className='flex items-center gap-2'>
            <span className='h-px w-8 bg-border-dark sm:w-10' />
            <span className='size-1.25 rounded-full bg-primary' />
            <span className='h-px w-8 bg-border-dark sm:w-10' />
          </span>
        </div>
        <IntervalTabs
          interval={interval}
          disabled={busy}
          onChange={chooseInterval}
        />
        {tiers()}
        {error && <Alert tone='error'>{error}</Alert>}
      </div>
    </section>
  )
}

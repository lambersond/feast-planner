import { useId } from 'react'
import { ArrowRight, ExternalLink, Heart } from 'lucide-react'
import Link from 'next/link'
import { Alert, Button, CircularLoader } from '@/components/common'
import { MANAGE_HINT } from '@/components/support/constants'
import { SUPPORT_PRICES, type SupportTier } from '@/constants/support'
import type { AccountSupport } from './types'

/** A supporter's tier, with thanks, and the way to manage it at Stripe. */
function Supporter({
  tier,
  opening,
  manage,
}: Readonly<
  Pick<AccountSupport, 'opening' | 'manage'> & { tier: SupportTier }
>) {
  const hintId = useId()

  return (
    <>
      <div className='flex items-center gap-3.5'>
        <span className='grid size-12 shrink-0 place-items-center rounded-full bg-page text-primary'>
          <Heart aria-hidden className='size-5' />
        </span>
        {/* One sentence on three lines; the full stop is for screen readers */}
        <p className='flex min-w-0 flex-col'>
          <span className='text-sm text-text-secondary'>
            You support Feast Planner at
          </span>{' '}
          <strong className='text-[1.375rem] leading-tight font-extrabold'>
            {SUPPORT_PRICES[tier].name}
          </strong>
          <span className='sr-only'>.</span>{' '}
          <span className='mt-0.5 text-[0.9375rem]'>Thank you!</span>
        </p>
      </div>
      <div className='flex flex-col gap-2 border-t border-border-light pt-4'>
        <Button
          variant='secondary'
          className='self-start'
          loading={opening === 'portal'}
          disabled={opening !== undefined}
          aria-describedby={hintId}
          onClick={manage}
        >
          Manage your support
          <ExternalLink aria-hidden className='size-4' />
        </Button>
        <p id={hintId} className='text-sm text-text-secondary'>
          {MANAGE_HINT}
        </p>
      </div>
    </>
  )
}

/** For someone who doesn't support it: the way to the support page. */
function NotSupporting() {
  return (
    <>
      <p>
        Everything in Feast Planner is free. If it helps you, you can support
        it.
      </p>
      {/* Drawn up close to the line it follows */}
      <Link
        href='/support'
        className='-mt-2.5 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
      >
        See ways to support
        <ArrowRight aria-hidden className='size-4' />
      </Link>
    </>
  )
}

/**
 * The support drawer: a supporter's tier, with the way to manage it at
 * Stripe, or the way to the support page, as nothing in Feast Planner needs
 * paying for. Why Stripe couldn't be opened stays said, even when the
 * support found after it isn't the same.
 */
export function SupportSection({
  support,
  loadError,
  opening,
  failure,
  manage,
}: Readonly<AccountSupport>) {
  if (loadError) return <Alert tone='error'>{loadError}</Alert>
  if (!support) {
    return <CircularLoader size='sm' label='Loading your support' />
  }

  return (
    <>
      {support.tier ? (
        <Supporter tier={support.tier} opening={opening} manage={manage} />
      ) : (
        <NotSupporting />
      )}
      {failure && <Alert tone='error'>{failure.message}</Alert>}
    </>
  )
}

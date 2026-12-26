'use client'

import { useId } from 'react'
import { CARD } from './styles'
import { SupportChoices } from './support-choices'
import { useSupport } from './use-support'
import { tierNote } from './utils'
import { Alert, Button, CircularLoader } from '@/components/common'
import { SUPPORT_PRICES } from '@/constants/support'

const HINT = 'text-sm text-text-secondary'

/**
 * How the person supports Feast Planner, which is up to them: nothing in it
 * needs paying for. It shows their tier, with the way to manage it at
 * Stripe, or the ways to support it, and thanks them when they come back
 * from paying. Stripe takes every payment.
 */
export function SupportSection() {
  const headingId = useId()
  const {
    support,
    loadError,
    returned,
    checkingTier,
    opening,
    error,
    open,
    headingRef,
  } = useSupport()
  const paid = returned === 'subscribed' || returned === 'paid'
  const note =
    returned === 'subscribed' ? tierNote(support, checkingTier) : undefined

  const body = () => {
    if (loadError) return <Alert tone='error'>{loadError}</Alert>
    if (!support) {
      return <CircularLoader size='sm' label='Loading your support' />
    }
    return (
      <>
        {support.tier ? (
          <>
            <p>
              You support Feast Planner at{' '}
              <b>{SUPPORT_PRICES[support.tier].name}</b>. Thank you!
            </p>
            <div className='flex flex-col gap-2'>
              <Button
                variant='secondary'
                className='self-start'
                loading={opening === 'portal'}
                disabled={opening !== undefined}
                onClick={() => open('portal')}
              >
                Manage your support
              </Button>
              <p className={HINT}>
                Change or cancel your tier, change your card, or see your
                invoices, at Stripe.
              </p>
            </div>
          </>
        ) : (
          <SupportChoices opening={opening} onChoose={open} />
        )}
        <p className={HINT}>
          Stripe takes the payment. Feast Planner never sees your card.
        </p>
        {error && <Alert tone='error'>{error}</Alert>}
      </>
    )
  }

  // The page shows it only once Stripe's keys are set, which the server
  // says again, as when they're taken away
  if (support?.available === false) return

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className='scroll-mt-20 text-xl font-bold outline-none'
      >
        Support Feast Planner
      </h2>
      <p className='text-text-secondary'>
        Everything in Feast Planner is free. If you use it, find it useful and
        can afford to, you can support it.
      </p>
      {paid && (
        <Alert tone='success' title='Thank you for supporting Feast Planner!'>
          {note}
        </Alert>
      )}
      {body()}
    </section>
  )
}

'use client'

import { Lock } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { MenuCard } from './menu-card'
import { PayWhatYouWant } from './pay-what-you-want'
import { useSupport } from './use-support'
import { failureOf, tierNote, viewerOf } from './utils'
import { YourSupport } from './your-support'
import { Alert } from '@/components/common'

/**
 * The ways to support Feast Planner, for whoever's looking: a tier from the
 * menu, or paying what they want once, with signing in first for someone
 * who isn't. A supporter sees their tier, with the way to manage it. Back
 * from paying at Stripe, it thanks them.
 */
export function SupportMenu() {
  // As next-auth says: nothing here sends anyone away, and someone taken
  // for signed out offline is offered signing in, which says it can't be
  const { status } = useSession()
  const {
    support,
    loadError,
    returned,
    checkingTier,
    opening,
    failure,
    choose,
    manage,
    thanksRef,
  } = useSupport(status === 'authenticated')
  const viewer = viewerOf(status, support, loadError)
  const yourTier = viewer === 'supporter' ? support?.tier : undefined
  const note =
    returned === 'subscribed' ? tierNote(support, checkingTier) : undefined

  return (
    <>
      {returned && (
        <div ref={thanksRef} tabIndex={-1} className='outline-none'>
          <Alert tone='success' title='Thank you for supporting Feast Planner!'>
            {note}
          </Alert>
        </div>
      )}
      {yourTier && (
        <YourSupport
          tier={yourTier}
          opening={opening}
          error={failureOf(failure, 'portal')}
          onManage={manage}
        />
      )}
      {loadError && <Alert tone='error'>{loadError}</Alert>}
      {viewer === 'unavailable' ? (
        <Alert>Support isn’t available right now. Try again later.</Alert>
      ) : (
        <>
          <MenuCard
            viewer={viewer}
            yourTier={yourTier}
            opening={opening}
            failure={failure}
            onChoose={choose}
            onManage={manage}
          />
          <PayWhatYouWant
            viewer={viewer}
            opening={opening}
            error={failureOf(failure, 'once')}
            onChoose={() => choose({ kind: 'once' })}
          />
        </>
      )}
      <p className='mx-auto max-w-125 text-center text-[0.8125rem] text-balance text-text-tertiary sm:text-sm'>
        <Lock className='mr-1 inline size-3.5 align-[-2px]' />
        Stripe takes the payment. Feast Planner never sees your card. Change or
        cancel any time from your account.
      </p>
    </>
  )
}

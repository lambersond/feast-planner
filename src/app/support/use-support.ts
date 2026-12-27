import { useEffect, useRef, useState } from 'react'
import { actionKey, returnFrom } from './utils'
import { checkoutPage, portalPage } from '@/components/support/support-api'
import { useStripePage } from '@/components/support/use-stripe-page'
import { useSupportState } from '@/components/support/use-support-state'
import type { SupportPageState } from './types'
import type { SupportReturn } from '@/constants/support'
import type { SupportChoice } from '@/schemas/support-schema'

// How often, and how many times, to look again for a new tier, which Stripe
// tells Feast Planner of a moment after Checkout
const TIER_CHECK_MS = 2000
const TIER_CHECKS = 15

/**
 * Whether, and at what tier, the person supports Feast Planner, once
 * they're `signedIn` and it's loaded, or why it couldn't be, and going to
 * Stripe to pay or to manage it. Coming back from Stripe, the address says
 * how, once, and is then put back as it was, so a reload doesn't say it
 * again; the thanks (`thanksRef`) is then focused. Back from subscribing,
 * it looks again for the new tier until it's there, for a while
 * (`checkingTier`).
 */
export function useSupport(signedIn: boolean): SupportPageState {
  const { support, loadError, reload } = useSupportState(signedIn)
  // Stripe may know of a tier the page doesn't show yet
  const { opening, failure, open } = useStripePage(reload)
  const [returned, setReturned] = useState<SupportReturn>()
  const [tierChecks, setTierChecks] = useState(0)
  const thanksRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const back = returnFrom(globalThis.location.href)
    if (!back) return
    setReturned(back.from)
    // With no state of its own, Next.js's router takes the address too
    globalThis.history.replaceState(undefined, '', back.href)
  }, [])

  const settled = support !== undefined || loadError !== undefined
  useEffect(() => {
    if (returned && settled) thanksRef.current?.focus()
  }, [returned, settled])

  // Each look, whether it finds the page's support or fails, counts, and
  // has the next one set, until there's a tier or none are left
  const checkingTier =
    returned === 'subscribed' &&
    support?.available === true &&
    !support.tier &&
    tierChecks < TIER_CHECKS
  useEffect(() => {
    if (!checkingTier) return
    const timer = setTimeout(() => {
      void reload().finally(() => setTierChecks(checks => checks + 1))
    }, TIER_CHECK_MS)
    return () => clearTimeout(timer)
  }, [checkingTier, tierChecks, reload])

  const choose = (choice: SupportChoice) => {
    void open(actionKey(choice), () => checkoutPage(choice))
  }
  const manage = () => {
    void open('portal', () => portalPage('support'))
  }

  return {
    support,
    loadError,
    returned,
    checkingTier,
    opening,
    failure,
    choose,
    manage,
    thanksRef,
  }
}

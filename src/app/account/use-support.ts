import { useEffect, useRef, useState } from 'react'
import { checkoutPage, fetchSupport, portalPage } from './support-api'
import { actionKey, returnFrom } from './utils'
import { errorMessage } from '@/utils/error-message'
import { loadPage } from '@/utils/page-load'
import type { StripeAction } from './types'
import type { SupportReturn } from '@/constants/support'
import type { SupportState } from '@/schemas/types'

// How often, and how many times, to look again for a new tier, which Stripe
// tells Feast Planner of a moment after Checkout
const TIER_CHECK_MS = 2000
const TIER_CHECKS = 15

/**
 * Whether, and at what tier, the person supports Feast Planner, once it's
 * loaded, or why it couldn't be, and going to Stripe to pay or to manage
 * it. Coming back from Stripe, the address says how, once, and is then put
 * back as it was, so a reload doesn't say it again; the section's heading
 * (`headingRef`) is then brought into view and focused. Back from
 * subscribing, it looks again for the new tier until it's there, for a
 * while (`checkingTier`).
 */
export function useSupport() {
  const [support, setSupport] = useState<SupportState>()
  const [loadError, setLoadError] = useState<string>()
  const [returned, setReturned] = useState<SupportReturn>()
  const [opening, setOpening] = useState<string>()
  const [error, setError] = useState<string>()
  const [tierChecks, setTierChecks] = useState(0)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let current = true
    fetchSupport()
      .then(loaded => {
        if (current) setSupport(loaded)
      })
      .catch(error_ => {
        if (current) setLoadError(errorMessage(error_, ''))
      })
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    const back = returnFrom(globalThis.location.href)
    if (!back) return
    setReturned(back.from)
    // With no state of its own, Next.js's router takes the address too
    // eslint-disable-next-line unicorn/no-null -- as History has it
    globalThis.history.replaceState(null, '', back.href)
  }, [])

  const settled = support !== undefined || loadError !== undefined
  useEffect(() => {
    if (!returned || !settled) return
    headingRef.current?.scrollIntoView({ block: 'start' })
    headingRef.current?.focus({ preventScroll: true })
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
      fetchSupport()
        .then(setSupport, () => {})
        .finally(() => setTierChecks(checks => checks + 1))
    }, TIER_CHECK_MS)
    return () => clearTimeout(timer)
  }, [checkingTier, tierChecks])

  // Coming back from Stripe with the browser's back button shows the page
  // as it was left, still waiting for Stripe, so it stops waiting
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => {
      if (event.persisted) setOpening(undefined)
    }
    globalThis.addEventListener('pageshow', shown)
    return () => globalThis.removeEventListener('pageshow', shown)
  }, [])

  const open = async (action: StripeAction) => {
    if (opening) return
    setOpening(actionKey(action))
    setError(undefined)
    try {
      loadPage(
        await (action === 'portal' ? portalPage() : checkoutPage(action)),
      )
    } catch (error_) {
      setOpening(undefined)
      setError(errorMessage(error_, 'Stripe couldn’t be opened. Try again.'))
      // Stripe may know of a tier the page doesn't show yet
      fetchSupport().then(setSupport, () => {})
    }
  }

  return {
    support,
    loadError,
    returned,
    checkingTier,
    opening,
    error,
    open,
    headingRef,
  }
}

import { useEffect, useState } from 'react'
import { checkoutPage, fetchSupport, portalPage } from './support-api'
import { actionKey, withoutThanks } from './utils'
import { errorMessage } from '@/utils/error-message'
import { loadPage } from '@/utils/page-load'
import type { StripeAction } from './types'
import type { SupportState } from '@/schemas/types'

/**
 * Whether, and at what tier, the person supports Feast Planner, once it's
 * loaded, or why it couldn't be, and going to Stripe to pay or to manage
 * it. Whether they've just come back from paying, which the address says
 * once and is then taken out of it, so a reload doesn't say it again.
 */
export function useSupport() {
  const [support, setSupport] = useState<SupportState>()
  const [loadError, setLoadError] = useState<string>()
  const [thanked, setThanked] = useState(false)
  const [opening, setOpening] = useState<string>()
  const [error, setError] = useState<string>()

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
    const cleaned = withoutThanks(globalThis.location.href)
    if (!cleaned) return
    setThanked(true)
    globalThis.history.replaceState(globalThis.history.state, '', cleaned)
  }, [])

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
    }
  }

  return { support, loadError, thanked, opening, error, open }
}

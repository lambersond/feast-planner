import { useEffect, useState } from 'react'
import { OPEN_FAILED } from './constants'
import { errorMessage } from '@/utils/error-message'
import { loadPage } from '@/utils/page-load'
import type { StripeFailure, StripePageControls } from './types'

/**
 * Going to one of Stripe's pages, to pay or to manage support: the key of
 * what's on its way there, so the button that opened it can say it's
 * waiting, or why it couldn't be opened, by the same key, so that button
 * says it. While one opens, nothing else can. `onFailed` is called when
 * one couldn't be opened, as Stripe may know of a tier the page doesn't
 * show yet.
 */
export function useStripePage(onFailed?: VoidFunction): StripePageControls {
  const [opening, setOpening] = useState<string>()
  const [failure, setFailure] = useState<StripeFailure>()

  // Coming back from Stripe with the browser's back button shows the page
  // as it was left, still waiting for Stripe, so it stops waiting
  useEffect(() => {
    const shown = (event: PageTransitionEvent) => {
      if (event.persisted) setOpening(undefined)
    }
    globalThis.addEventListener('pageshow', shown)
    return () => globalThis.removeEventListener('pageshow', shown)
  }, [])

  const open = async (key: string, page: () => Promise<string>) => {
    if (opening) return
    setOpening(key)
    setFailure(undefined)
    try {
      loadPage(await page())
    } catch (error) {
      setOpening(undefined)
      setFailure({ key, message: errorMessage(error, OPEN_FAILED) })
      onFailed?.()
    }
  }

  return { opening, failure, open }
}

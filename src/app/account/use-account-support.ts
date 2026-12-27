import { portalPage } from '@/components/support/support-api'
import { useStripePage } from '@/components/support/use-stripe-page'
import { useSupportState } from '@/components/support/use-support-state'
import type { AccountSupport } from './types'

/**
 * How the person supports Feast Planner, once it's loaded, when support is
 * set up (`enabled`), for the support row and its drawer, and going to
 * Stripe's portal to manage it (`manage`), which sends them back to the
 * drawer.
 */
export function useAccountSupport(enabled: boolean): AccountSupport {
  const state = useSupportState(enabled)
  // Stripe may know of a tier the page doesn't show yet
  const { opening, failure, open } = useStripePage(state.reload)

  const manage = () => {
    void open('portal', () => portalPage('account'))
  }

  return { ...state, opening, failure, manage }
}

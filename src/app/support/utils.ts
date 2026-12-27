import {
  SUPPORT_PRICES,
  SUPPORT_RETURNS,
  type SupportInterval,
  type SupportReturn,
  type SupportTier,
} from '@/constants/support'
import type { SessionStatus, Viewer } from './types'
import type { StripeFailure } from '@/components/support/types'
import type { SupportChoice } from '@/schemas/support-schema'
import type { SupportState } from '@/schemas/types'

/** A tier's price each month or each year, such as "$5". */
export const tierPrice = (tier: SupportTier, interval: SupportInterval) =>
  `$${SUPPORT_PRICES[tier][interval]}`

/** How often a price is paid, such as "a month". */
export const perLabel = (interval: SupportInterval) => `a ${interval}`

/** A tier's price, such as "$3 a month". */
export const priceLabel = (tier: SupportTier, interval: SupportInterval) =>
  `${tierPrice(tier, interval)} ${perLabel(interval)}`

/** The button to pay for a tier, such as "Support at Delicious · $5 a month". */
export const supportLabel = (tier: SupportTier, interval: SupportInterval) =>
  `Support at ${SUPPORT_PRICES[tier].name} · ${priceLabel(tier, interval)}`

/**
 * What's being opened at Stripe to pay for a choice, as one word, such as
 * "tasty-month" or "once", so the button that opened it can say it's
 * waiting.
 */
export const actionKey = (choice: SupportChoice) =>
  choice.kind === 'once' ? choice.kind : `${choice.tier}-${choice.interval}`

/** Why what `key` opened at Stripe couldn't be, if that's what failed. */
export const failureOf = (failure: StripeFailure | undefined, key: string) =>
  failure?.key === key ? failure.message : undefined

/**
 * Who's looking at the page: someone signed out, or signed in, at a tier or
 * not, once that's known, or nobody while support isn't available. When
 * their support can't be loaded, they're offered the tiers, which Stripe
 * won't let a supporter pay for twice.
 */
export function viewerOf(
  status: SessionStatus,
  support: SupportState | undefined,
  loadError: string | undefined,
): Viewer {
  if (status === 'unauthenticated') return 'signed-out'
  if (status === 'loading') return 'loading'
  if (support?.available === false) return 'unavailable'
  if (support?.tier) return 'supporter'
  if (support || loadError !== undefined) return 'signed-in'
  return 'loading'
}

/**
 * What the thanks for subscribing says of the new tier while the page
 * hasn't heard of it: that it's coming, while the page still looks for it,
 * or else how to see it. Nothing once it shows, or when the page can't.
 */
export function tierNote(support: SupportState | undefined, checking: boolean) {
  if (!support?.available || support.tier) return
  return checking
    ? 'Your tier will show here in a moment.'
    : 'Your tier can take a few minutes to show here. Refresh the page to see it.'
}

const isReturn = (mark: string | null): mark is SupportReturn =>
  SUPPORT_RETURNS.includes(mark as SupportReturn)

/**
 * How Stripe sent the person back, as the page's address says
 * (`?support=paid`), with the address without it, or nothing when it
 * doesn't say.
 */
export function returnFrom(href: string) {
  const url = new URL(href)
  const from = url.searchParams.get('support')
  if (!isReturn(from)) return
  url.searchParams.delete('support')
  return { from, href: url.href }
}

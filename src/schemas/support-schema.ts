import { z } from 'zod'
import {
  PORTAL_RETURNS,
  SUPPORT_INTERVALS,
  SUPPORT_TIERS,
} from '@/constants/support'

/**
 * How someone chose to support Feast Planner: a tier, paid each month or
 * each year, or a one-time payment of the amount they choose at Stripe.
 */
export const supportChoiceSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('tier'),
    tier: z.enum(SUPPORT_TIERS),
    interval: z.enum(SUPPORT_INTERVALS),
  }),
  z.object({ kind: z.literal('once') }),
])

export type SupportChoice = z.infer<typeof supportChoiceSchema>

/** Opening Stripe's Customer Portal: which page it sends them back to. */
export const portalRequestSchema = z.object({
  // Old clients, which only opened it from the account page, send nothing
  returnTo: z.enum(PORTAL_RETURNS).default('account'),
})

export type PortalRequest = z.infer<typeof portalRequestSchema>

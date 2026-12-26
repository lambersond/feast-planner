import { z } from 'zod'
import { SUPPORT_INTERVALS, SUPPORT_TIERS } from '@/constants/support'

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

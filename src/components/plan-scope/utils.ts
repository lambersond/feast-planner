import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household } from '@/schemas/types'

/**
 * Whose plan a page shows, for the line under its heading while the switch
 * shows: "For The Testers", or "Just for you".
 */
export function planOwner(
  scope: PlanScopeName,
  household: Pick<Household, 'displayName'>,
) {
  return scope === 'household' ? `For ${household.displayName}` : 'Just for you'
}

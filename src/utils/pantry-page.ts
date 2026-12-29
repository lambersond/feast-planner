import type { BackLink, PantryFrom } from './types'

// Where the pantry goes back to: the page it was opened from, or else the
// shopping list, which leads to it
const PLAN_MEALS: BackLink = { href: '/plan', label: 'Plan meals' }
const SHOPPING_LIST: BackLink = {
  href: '/shopping-list',
  label: 'Shopping list',
}

/**
 * The pantry's page, which links back to the page it's opened `from`, as
 * "/pantry?from=planner", or to the shopping list without one.
 */
export const pantryHref = (from?: PantryFrom) =>
  from ? `/pantry?from=${from}` : '/pantry'

/**
 * Where the pantry links back to, as its address says it was opened `from`:
 * Plan meals, or else the shopping list.
 */
export const pantryBack = (from?: string | null): BackLink =>
  from === 'planner' ? PLAN_MEALS : SHOPPING_LIST

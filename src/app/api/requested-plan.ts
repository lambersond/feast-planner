import { errorResponse } from '@/lib/auth-handlers'
import { planScopeSchema } from '@/schemas/household-schema'
import { planScopeFor } from '@/server/household/plan-scope'
import type { PlanScope } from '@/server/household/types'

const INVALID_SCOPE = 'Say which plan it’s for: household or me.'

/** The `scope` a JSON body names, if it's an object that has one. */
export const scopeIn = (body: unknown) =>
  typeof body === 'object' && body !== null && 'scope' in body
    ? body.scope
    : undefined

/**
 * The meal plan and shopping list a request is about, from the `scope` it
 * names in its query or its JSON body: the household's, unless it asks for
 * the person's own with 'me', or they're in none. A refusal when it names a
 * plan that isn't one.
 */
export async function requestedPlan(
  userId: number,
  scope: unknown,
): Promise<PlanScope | Response> {
  // A query without one gives null
  const asked = planScopeSchema.optional().safeParse(scope ?? undefined)
  if (!asked.success) return errorResponse('INVALID_SCOPE', INVALID_SCOPE, 400)
  return planScopeFor(userId, asked.data)
}

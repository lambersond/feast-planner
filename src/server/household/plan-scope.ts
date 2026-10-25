import 'server-only'
import { findMembership } from './household-repository'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Prisma } from '@prisma/client'

/**
 * Whose meal plan and shopping list a request is about: the person's own, or
 * their household's. Every planned meal and list belongs to exactly one.
 */
export type PlanScope =
  | { name: 'me'; userId: number }
  | { name: 'household'; userId: number; householdId: number }

/**
 * The plan someone means. The household's is the one they get unless they
 * ask for their own; asking for a household's when they're in none (as a
 * device that remembers one they've left does) gets their own.
 */
export async function planScopeFor(
  userId: number,
  requested?: PlanScopeName,
): Promise<PlanScope> {
  if (requested !== 'me') {
    const membership = await findMembership(userId)
    if (membership) {
      return { name: 'household', userId, householdId: membership.householdId }
    }
  }
  return { name: 'me', userId }
}

/** The rows that belong to a plan, for planned meals and shopping lists. */
export function ownedBy(
  scope: PlanScope,
): Prisma.PlannedMealWhereInput & Prisma.ShoppingListWhereInput {
  return scope.name === 'household'
    ? { householdId: scope.householdId }
    : // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
      { userId: scope.userId, householdId: null }
}

/** The columns a new planned meal or list needs to belong to a plan. */
export function ownerOf(scope: PlanScope) {
  return scope.name === 'household'
    ? { householdId: scope.householdId }
    : { userId: scope.userId }
}

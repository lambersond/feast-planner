import 'server-only'
import {
  changeHousehold,
  type Db,
  findMembership,
} from './household-repository'
import prisma from '@/lib/prisma'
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

/**
 * Runs `change` to a plan, which checks the recipes the person can see and
 * writes what follows, through one transaction in turn with changes to the
 * members of their household. So nobody leaves it, taking their recipes off
 * its plan and its members' own, between what's checked and what's written.
 * Undefined when they left the household whose plan it is, or joined
 * another, while this waited its turn. Out of a household, nobody's leaving
 * changes what they see, so it runs as it is.
 */
export async function changePlan<T>(
  scope: PlanScope,
  change: (db: Db) => Promise<T>,
): Promise<T | undefined> {
  const membership =
    scope.name === 'household' ? scope : await findMembership(scope.userId)
  if (!membership) return change(prisma)

  const { householdId } = membership

  return changeHousehold(householdId, async db => {
    // Read again in turn, as they may have left it meanwhile
    const now = await findMembership(scope.userId, db)
    const stayed = now?.householdId === householdId
    // Their own plan is still theirs once they've left, and out of a
    // household they see only what they made or saved
    const ownOutOfOne = scope.name === 'me' && !now
    return stayed || ownOutOfOne ? change(db) : undefined
  })
}

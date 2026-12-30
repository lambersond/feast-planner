import 'server-only'
import { changeHousehold, findMembership } from './household-repository'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { PlanScope } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Prisma } from '@prisma/client'

// Changes to the plan of someone in no household take this lock, with their
// id, in turn, as a household's take its own, so two at once, as from two
// devices, can't both mark a meal's main dish
const OWN_PLAN_LOCK = 6_250_118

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

/**
 * The rows that belong to a plan, for planned meals and shopping lists, and
 * to the pantry that goes with it, with the swaps it keeps for recipes.
 */
export function ownedBy(
  scope: PlanScope,
): Prisma.PlannedMealWhereInput &
  Prisma.ShoppingListWhereInput &
  Prisma.PantryItemWhereInput &
  Prisma.PersonalSwapWhereInput {
  return scope.name === 'household'
    ? { householdId: scope.householdId }
    : // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
      { userId: scope.userId, householdId: null }
}

/**
 * The columns a new planned meal or list needs to belong to a plan, and a
 * new pantry item or swap to its pantry.
 */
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
 * changes what they see, so it runs in a transaction of its own, in turn
 * with their other changes to their plan.
 */
export async function changePlan<T>(
  scope: PlanScope,
  change: (db: Db) => Promise<T>,
): Promise<T | undefined> {
  const membership =
    scope.name === 'household' ? scope : await findMembership(scope.userId)
  if (!membership) {
    return prisma.$transaction(async tx => {
      // $queryRaw can't read the lock function's empty result
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${OWN_PLAN_LOCK}::int, ${scope.userId}::int)`
      return change(tx)
    })
  }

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

import 'server-only'
import { ownedBy, ownerOf } from '../household/plan-scope'
import { PANTRY_LIMITS } from '@/constants'
import prisma from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { Db } from '../types'
import type { KeptSwap } from './types'
import type { Prisma } from '@prisma/client'

const swapFields = {
  recipeId: true,
  insteadOf: true,
  name: true,
  use: true,
} satisfies Prisma.PersonalSwapSelect

/**
 * The swaps a kitchen keeps, on the recipes with these ids, or on any. A
 * save stops at the limit, so a kitchen has no more than that to read.
 */
export function findSwaps(
  scope: PlanScope,
  recipeIds?: number[],
  db: Db = prisma,
) {
  return db.personalSwap.findMany({
    where: {
      ...ownedBy(scope),
      ...(recipeIds && { recipeId: { in: recipeIds } }),
    },
    orderBy: { id: 'asc' },
    take: PANTRY_LIMITS.swaps,
    select: swapFields,
  })
}

/** How many swaps a kitchen keeps on recipes other than this one. */
export function countSwaps(scope: PlanScope, notRecipeId: number, db: Db) {
  return db.personalSwap.count({
    where: { ...ownedBy(scope), recipeId: { not: notRecipeId } },
  })
}

/** Replaces the swaps a kitchen keeps for a recipe with these. */
export async function replaceSwaps(
  scope: PlanScope,
  recipeId: number,
  swaps: KeptSwap[],
  db: Db,
) {
  await db.personalSwap.deleteMany({ where: { ...ownedBy(scope), recipeId } })
  if (swaps.length === 0) return
  await db.personalSwap.createMany({
    data: swaps.map(swap => ({ ...ownerOf(scope), recipeId, ...swap })),
  })
}

import 'server-only'
import { PANTRY_LOCKS } from '../constants'
import { ownedBy, ownerOf } from '../household/plan-scope'
import prisma from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { Db } from '../types'
import type { Prisma } from '@prisma/client'

// Changing a pantry takes its lock, in turn, so adds sent at once can't
// both pass the limit on the same count, or each add the same thing
const lockOf = (scope: PlanScope) =>
  scope.name === 'household'
    ? { lock: PANTRY_LOCKS.household, id: scope.householdId }
    : { lock: PANTRY_LOCKS.own, id: scope.userId }

const itemFields = {
  id: true,
  name: true,
  seenOn: true,
} satisfies Prisma.PantryItemSelect

export type PantryRow = Prisma.PantryItemGetPayload<{
  select: typeof itemFields
}>

/**
 * Runs `change` in one transaction, after any other change to the pantry
 * through here, so it reads the pantry as it was left.
 */
export function changePantry<T>(
  scope: PlanScope,
  change: (db: Db) => Promise<T>,
) {
  const { lock, id } = lockOf(scope)
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lock}::int, ${id}::int)`
    return change(tx)
  })
}

/**
 * Everything in the pantry. Adds stop at the limit, so a pantry has no more
 * than that to read.
 */
export function findItems(scope: PlanScope, db: Db = prisma) {
  return db.pantryItem.findMany({
    where: ownedBy(scope),
    orderBy: { id: 'asc' },
    select: itemFields,
  })
}

/** Adds things to the pantry by name, seen on the day `seenOn`. */
export async function addItems(
  scope: PlanScope,
  names: string[],
  seenOn: Date,
  db: Db,
) {
  await db.pantryItem.createMany({
    data: names.map(name => ({ ...ownerOf(scope), name, seenOn })),
  })
}

/**
 * Marks things in the pantry as seen on the day `seenOn`. One seen on a
 * later day keeps that day, as when Undo puts back, with its old day,
 * something someone added again meanwhile.
 */
export async function markSeen(
  scope: PlanScope,
  ids: number[],
  seenOn: Date,
  db: Db,
) {
  await db.pantryItem.updateMany({
    where: { ...ownedBy(scope), id: { in: ids }, seenOn: { lt: seenOn } },
    data: { seenOn },
  })
}

/** Takes something out of the pantry. False when it isn't there. */
export async function deleteItem(scope: PlanScope, id: number, db: Db) {
  const { count } = await db.pantryItem.deleteMany({
    where: { ...ownedBy(scope), id },
  })
  return count > 0
}

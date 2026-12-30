import 'server-only'
import { PANTRY_LOCKS } from '../constants'
import { isUniqueViolation } from '../db-errors'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { NewInvite } from './types'
import type { Prisma } from '@prisma/client'

// Changes to a household's members and invitations take this lock, with its
// id, in turn, so two people accepting at once can't both take its last
// place, and invitations sent at once can't all pass its limits
const CHANGE_LOCK = 3_917_204

// The order members joined in, which puts the owner first: joins are
// decided one at a time, so later ones have higher ids
const JOIN_ORDER = { id: 'asc' } as const

const memberFields = {
  userId: true,
  joinedAt: true,
  user: { select: { name: true, image: true } },
} satisfies Prisma.HouseholdMemberSelect

const inviteFields = {
  id: true,
  email: true,
  invitedById: true,
  expiresAt: true,
  invitedBy: { select: { name: true } },
} satisfies Prisma.HouseholdInviteSelect

const householdFields = (now: Date) =>
  ({
    id: true,
    name: true,
    members: { orderBy: JOIN_ORDER, select: memberFields },
    invites: {
      where: { expiresAt: { gt: now } },
      orderBy: { id: 'asc' },
      select: inviteFields,
    },
  }) satisfies Prisma.HouseholdSelect

export type HouseholdRow = Prisma.HouseholdGetPayload<{
  select: ReturnType<typeof householdFields>
}>

const notExpired = (now: Date) => ({ expiresAt: { gt: now } })

// An invitation the person invited can still see and answer: waiting, and
// not declined. The household sees a declined one as still waiting.
const answerable = (now: Date) => ({
  ...notExpired(now),
  // eslint-disable-next-line unicorn/no-null -- how Prisma finds an empty column
  declinedAt: null,
})

/**
 * Runs `change` in one transaction, after any other change to the
 * household through here, so it reads the household as they left it.
 */
export function changeHousehold<T>(
  householdId: number,
  change: (db: Db) => Promise<T>,
) {
  return prisma.$transaction(async tx => {
    // $queryRaw can't read the lock function's empty result
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CHANGE_LOCK}::int, ${householdId}::int)`
    return change(tx)
  })
}

/**
 * Runs `read` in one transaction, once any change to the household through
 * here is done, holding the next one off until it's done too. Reads don't
 * wait for each other.
 */
export function readHousehold<T>(
  householdId: number,
  read: (db: Db) => Promise<T>,
) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(${CHANGE_LOCK}::int, ${householdId}::int)`
    return read(tx)
  })
}

/** The household someone is in, if they're in one. */
export async function findMembership(userId: number, db: Db = prisma) {
  const member = await db.householdMember.findUnique({
    where: { userId },
    select: { householdId: true },
  })
  return member ?? undefined
}

/** The name and address on someone's account. */
export async function findAccount(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  })
  return user ?? undefined
}

/**
 * The household someone is in, with its invitations still waiting, as its
 * members see it.
 */
export async function findHouseholdOf(userId: number, now: Date) {
  const household = await prisma.household.findFirst({
    where: { members: { some: { userId } } },
    select: householdFields(now),
  })
  return household ?? undefined
}

/**
 * A household's name and its members' accounts, in the order they joined,
 * as a change to it checks them.
 */
export async function findMembers(householdId: number, db: Db = prisma) {
  const household = await db.household.findUnique({
    where: { id: householdId },
    select: {
      name: true,
      members: {
        orderBy: JOIN_ORDER,
        select: { userId: true, user: { select: { name: true, email: true } } },
      },
    },
  })
  return household ?? undefined
}

/**
 * Moves someone's own pantry into a household that has none, so it's the
 * one the household uses. A household that has a pantry keeps it, and theirs
 * stays aside for if they leave. The swaps they keep for recipes move the
 * same way, on their own test: into a household that keeps none, whatever
 * its pantry has. It takes both pantries' locks first, in `db`'s
 * transaction, so an add to either, or a save of swaps, that's under way is
 * in, and seen, before it moves anything. A change to a pantry takes only
 * that pantry's lock, and nothing takes a household's own lock after a
 * pantry's, so none of these can wait on each other. In SQL, as Prisma
 * empties a column only when given null, which this project doesn't write.
 */
export async function movePantryIn(
  userId: number,
  householdId: number,
  db: Db,
) {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(${PANTRY_LOCKS.own}::int, ${userId}::int)`
  await db.$executeRaw`SELECT pg_advisory_xact_lock(${PANTRY_LOCKS.household}::int, ${householdId}::int)`
  await db.$executeRaw`
    UPDATE "PantryItem" SET "userId" = NULL, "householdId" = ${householdId}
    WHERE "userId" = ${userId}
      AND NOT EXISTS (
        SELECT 1 FROM "PantryItem" WHERE "householdId" = ${householdId})`
  await db.$executeRaw`
    UPDATE "PersonalSwap" SET "userId" = NULL, "householdId" = ${householdId}
    WHERE "userId" = ${userId}
      AND NOT EXISTS (
        SELECT 1 FROM "PersonalSwap" WHERE "householdId" = ${householdId})`
}

/**
 * Makes a household with someone as its first member, and so its owner,
 * moving their pantry into it in the same transaction, so it's never out of
 * sight. Undefined when they're in one already.
 */
export async function createHousehold(userId: number, name: string) {
  try {
    return await prisma.$transaction(async tx => {
      const household = await tx.household.create({
        data: { name, members: { create: { userId } } },
        select: { id: true },
      })
      await movePantryIn(userId, household.id, tx)
      return household
    })
  } catch (error) {
    if (isUniqueViolation(error)) return
    throw error
  }
}

/** Renames the household someone is in. False when they're in none. */
export async function renameHouseholdOf(userId: number, name: string) {
  const { count } = await prisma.household.updateMany({
    where: { members: { some: { userId } } },
    data: { name },
  })
  return count > 0
}

/** Adds someone to a household. False when they're in one already. */
export async function addMember(householdId: number, userId: number, db: Db) {
  // Skipped rather than failed, which would end the transaction
  const { count } = await db.householdMember.createMany({
    data: [{ householdId, userId }],
    skipDuplicates: true,
  })
  return count > 0
}

export async function removeMember(
  householdId: number,
  userId: number,
  db: Db,
) {
  await db.householdMember.deleteMany({ where: { householdId, userId } })
}

/** Deletes a household, with its invitations. */
export async function deleteHousehold(householdId: number, db: Db) {
  await db.household.delete({ where: { id: householdId } })
}

/**
 * Deletes what's no longer needed: a household's expired invitations, and
 * the record of invitations anyone made before `sentBefore`, which no
 * longer count, including those of households that have gone.
 */
export async function deleteExpired(
  householdId: number,
  now: Date,
  sentBefore: Date,
  db: Db,
) {
  await db.householdInvite.deleteMany({
    where: { householdId, expiresAt: { lte: now } },
  })
  await db.householdInviteSent.deleteMany({
    where: { createdAt: { lt: sentBefore } },
  })
}

/** Deletes the expired invitations of the household someone is in. */
export async function deleteExpiredOf(userId: number, now: Date) {
  await prisma.householdInvite.deleteMany({
    where: {
      household: { members: { some: { userId } } },
      expiresAt: { lte: now },
    },
  })
}

/** How many invitations a household has waiting. */
export function countInvites(householdId: number, now: Date, db: Db) {
  return db.householdInvite.count({
    where: { householdId, ...notExpired(now) },
  })
}

/** How many invitations a household has made since `since`. */
export function countSent(householdId: number, since: Date, db: Db) {
  return db.householdInviteSent.count({
    where: { householdId, createdAt: { gte: since } },
  })
}

/**
 * How many invitations someone has made since `since`, in any household,
 * including ones since deleted.
 */
export function countSentBy(userId: number, since: Date, db: Db) {
  return db.householdInviteSent.count({
    where: { invitedById: userId, createdAt: { gte: since } },
  })
}

/**
 * Gives an invitation waiting for an address a new expiry. False when the
 * household has none waiting for it.
 */
export async function renewInvite(
  householdId: number,
  email: string,
  now: Date,
  expiresAt: Date,
  db: Db,
) {
  const { count } = await db.householdInvite.updateMany({
    where: { householdId, email, ...notExpired(now) },
    data: { expiresAt },
  })
  return count > 0
}

/**
 * Adds an invitation, counting it toward the household's daily number, and
 * its sender's.
 */
export async function addInvite(invite: NewInvite, db: Db) {
  await db.householdInvite.create({ data: invite, select: { id: true } })
  await db.householdInviteSent.create({
    data: { householdId: invite.householdId, invitedById: invite.invitedById },
    select: { id: true },
  })
}

/** A household's invitation, if it's waiting, with who sent it. */
export async function findInvite(
  householdId: number,
  id: number,
  now: Date,
  db: Db,
) {
  const invite = await db.householdInvite.findFirst({
    where: { id, householdId, ...notExpired(now) },
    select: { invitedById: true },
  })
  return invite ?? undefined
}

/** Deletes an invitation. False when it was gone already. */
export async function deleteInvite(id: number, db: Db) {
  const { count } = await db.householdInvite.deleteMany({ where: { id } })
  return count > 0
}

/**
 * The invitations waiting for an address, but those it declined, with who
 * sent them and the name of the household, which is all someone outside it
 * sees of it.
 */
export function findInvitationsTo(email: string, now: Date) {
  return prisma.householdInvite.findMany({
    where: { email, ...answerable(now) },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      expiresAt: true,
      invitedBy: { select: { name: true } },
      household: { select: { name: true } },
    },
  })
}

/**
 * An invitation waiting for an address, and its household, if it's there
 * and wasn't declined.
 */
export async function findInvitationTo(
  id: number,
  email: string,
  now: Date,
  db: Db = prisma,
) {
  const invite = await db.householdInvite.findFirst({
    where: { id, email, ...answerable(now) },
    select: { householdId: true },
  })
  return invite ?? undefined
}

/**
 * Declines an invitation waiting for an address: it's hidden from the
 * address, but the household still sees it waiting until it expires. False
 * when it isn't there, or was declined already.
 */
export async function declineInvitationTo(
  id: number,
  email: string,
  now: Date,
) {
  const { count } = await prisma.householdInvite.updateMany({
    where: { id, email, ...answerable(now) },
    data: { declinedAt: now },
  })
  return count > 0
}

/**
 * The people whose account is at an address, compared in lower case, as
 * the invitations to them are.
 */
export async function findUserIdsByEmail(email: string) {
  // Prisma compares without case using ILIKE, where _ and % in an address
  // would match other letters
  const users = await prisma.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM "User" WHERE lower("email") = ${email}`
  return users.map(user => user.id)
}

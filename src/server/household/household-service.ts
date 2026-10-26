import 'server-only'
import { after } from 'next/server'
import { firstDayToCome, toStoredDate } from '../calendar-day'
import * as mealPlans from '../meal-plan/meal-plan-repository'
import * as noticeRepository from '../plan-notice/plan-notice-repository'
import { libraryRecipeIds } from '../recipe/recipe-access'
import * as repository from './household-repository'
import { firstName, type Named, nameOf } from './member-name'
import { HOUSEHOLD_LIMITS as LIMITS } from '@/constants'
import { planNoticeService } from '@/server/plan-notice'
import { pushService } from '@/server/push'
import type { PlanScope } from './plan-scope'
import type {
  Household,
  HouseholdState,
  Invitation,
  PushMessage,
} from '@/schemas/household-schema'

export type HouseholdFailure = {
  error:
    | 'ALREADY_IN_HOUSEHOLD'
    | 'NO_HOUSEHOLD'
    | 'NOT_FOUND'
    | 'NOT_OWNER'
    | 'NOT_ALLOWED'
    | 'SELF_INVITE'
    | 'ALREADY_MEMBER'
    | 'HOUSEHOLD_FULL'
    | 'INVITE_LIMIT'
  message: string
}

const refusal = (
  error: HouseholdFailure['error'],
  message: string,
): HouseholdFailure => ({ error, message })

const IN_ONE_ALREADY = refusal(
  'ALREADY_IN_HOUSEHOLD',
  'You’re in a household already. Leave it to make another.',
)
const JOINING_WHILE_IN_ONE = refusal(
  'ALREADY_IN_HOUSEHOLD',
  'Leave your household to join another.',
)
const NO_HOUSEHOLD = refusal('NO_HOUSEHOLD', 'You’re not in a household.')
const YOU_NOT_FOUND = refusal('NOT_FOUND', 'You’re not in a household.')
const MEMBER_NOT_FOUND = refusal(
  'NOT_FOUND',
  'That person isn’t in your household.',
)
const NOT_OWNER = refusal(
  'NOT_OWNER',
  'Only the household’s owner can remove people from it.',
)
const SELF_INVITE = refusal('SELF_INVITE', 'That’s your own address.')
const ALREADY_MEMBER = refusal(
  'ALREADY_MEMBER',
  'They’re already in your household.',
)
const FULL = refusal(
  'HOUSEHOLD_FULL',
  `A household can have up to ${LIMITS.members} people, counting invitations waiting for an answer.`,
)
const FULL_OF_MEMBERS = refusal(
  'HOUSEHOLD_FULL',
  `That household has ${LIMITS.members} people already.`,
)
const INVITE_LIMIT = refusal(
  'INVITE_LIMIT',
  `Your household can send up to ${LIMITS.invitesPerDay} invitations a day. Try again tomorrow.`,
)
const SENDER_LIMIT = refusal(
  'INVITE_LIMIT',
  `You can send up to ${LIMITS.invitesPerDay} invitations a day. Try again tomorrow.`,
)
const INVITATION_NOT_FOUND = refusal(
  'NOT_FOUND',
  'That invitation isn’t there anymore.',
)
const NOT_ALLOWED = refusal(
  'NOT_ALLOWED',
  'Only the owner, or whoever sent it, can cancel an invitation.',
)

const DAY_MS = 86_400_000

const dayBefore = (now: Date) => new Date(now.getTime() - DAY_MS)

const expiryFrom = (now: Date) =>
  new Date(now.getTime() + LIMITS.inviteDays * DAY_MS)

/** Names as a list is said: "Alex", "Alex and Sam", "Alex, Sam and Jo". */
function listed(names: string[]) {
  if (names.length < 2) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

// Members are read in the order they joined, and the first of them owns
// the household
const ownerOf = (memberIds: number[]) => memberIds[0]

/** The household as the person asking, one of its members, sees it. */
function toHousehold(row: repository.HouseholdRow, userId: number): Household {
  const ownerId = ownerOf(row.members.map(member => member.userId))
  const youOwn = ownerId === userId
  const members = row.members.map(member => ({
    userId: member.userId,
    name: member.user.name ?? '',
    image: member.user.image ?? '',
    owner: member.userId === ownerId,
    you: member.userId === userId,
    joinedAt: member.joinedAt.toISOString(),
  }))
  const invites = row.invites.map(invite => ({
    id: invite.id,
    email: invite.email,
    invitedBy: nameOf(invite.invitedBy),
    expiresAt: invite.expiresAt.toISOString(),
    canCancel: youOwn || invite.invitedById === userId,
  }))

  return {
    id: row.id,
    name: row.name,
    displayName:
      row.name || listed(row.members.map(member => firstName(member.user))),
    members,
    invites,
    youOwn,
    full: members.length + invites.length >= LIMITS.members,
  }
}

/** The household someone is in, if they're in one, as they see it. */
async function householdFor(userId: number, now = new Date()) {
  await repository.deleteExpiredOf(userId, now)
  const row = await repository.findHouseholdOf(userId, now)
  return row && toHousehold(row, userId)
}

/** What a change answers with: the household as the person now sees it. */
async function withHousehold(userId: number) {
  const household = await householdFor(userId)
  return household ? { household } : NO_HOUSEHOLD
}

/**
 * The address on someone's account, in lower case, as invitations are
 * sent to. It's the one Google signed them in with, not one they give.
 */
async function accountOf(userId: number) {
  const account = await repository.findAccount(userId)
  return account && { ...account, email: account.email.toLowerCase() }
}

/** The ids of a household's members, the owner first. */
async function memberIds(householdId: number, db: repository.Db) {
  const household = await repository.findMembers(householdId, db)
  return household?.members.map(member => member.userId) ?? []
}

/**
 * The invitations waiting for someone, from other households, with only
 * who sent each and the household's name, since they're outside it.
 */
async function invitationsTo(userId: number, now: Date) {
  const account = await accountOf(userId)
  if (!account) return []

  const rows = await repository.findInvitationsTo(account.email, now)
  return rows.map((row): Invitation => ({
    id: row.id,
    from: nameOf(row.invitedBy),
    household: row.household.name,
    expiresAt: row.expiresAt.toISOString(),
  }))
}

/**
 * Someone's household, if they're in one, the invitations to them, and
 * their notices about its plan, with when they were read: before reading
 * them, so one changed while they were read stays new once they're seen.
 */
export async function getState(
  userId: number,
  now = new Date(),
): Promise<HouseholdState> {
  const [household, invitations, { notices, planNotices }] = await Promise.all([
    householdFor(userId, now),
    invitationsTo(userId, now),
    planNoticeService.noticesFor(userId, now),
  ])
  return {
    ...(household && { household }),
    invitations,
    notices,
    noticesAt: now.toISOString(),
    planNotices,
  }
}

/** Makes a household, which its maker owns, unless they're in one. */
export async function createHousehold(userId: number, name = '') {
  // A person's membership is unique, so two made at once can't both be kept
  if (!(await repository.createHousehold(userId, name))) return IN_ONE_ALREADY
  return withHousehold(userId)
}

/** Names the household someone is in, or clears its name with ''. */
export async function renameHousehold(userId: number, name: string) {
  if (!(await repository.renameHouseholdOf(userId, name))) return NO_HOUSEHOLD
  return withHousehold(userId)
}

// Meals from yesterday on, as the server's clock has it in UTC, may still be
// to come where it's earlier in the day
const upcomingFrom = (now: Date) => toStoredDate(firstDayToCome(now))

/** A plan, and the people who see it. */
type PlanAndPeople = { scope: PlanScope; people: number[] }

/**
 * The plans whose people may no longer see recipes once someone has left
 * the household: theirs, each remaining member's own, and the household's,
 * unless it went with its last member.
 */
function plansAfterLeaving(
  householdId: number,
  leaverId: number,
  remaining: number[],
): PlanAndPeople[] {
  const own = (userId: number): PlanAndPeople => ({
    scope: { name: 'me', userId },
    people: [userId],
  })
  const [anyone] = remaining
  const household: PlanAndPeople[] =
    anyone === undefined
      ? []
      : [
          {
            scope: { name: 'household', userId: anyone, householdId },
            people: remaining,
          },
        ]
  return [own(leaverId), ...remaining.map(userId => own(userId)), ...household]
}

/**
 * The recipes, out of `recipeIds`, in any of these people's library. Other
 * people's public recipes aren't, though anyone can see them: the app shows
 * each meal on a plan from the library, so a meal made with one could be
 * neither seen nor taken off, while it still went on the shopping list.
 */
async function seenByAny(
  people: number[],
  recipeIds: number[],
  db: repository.Db,
) {
  const seen = new Set<number>()
  for (const userId of people) {
    const unseen = recipeIds.filter(id => !seen.has(id))
    if (unseen.length === 0) break
    for (const id of await libraryRecipeIds(userId, unseen, db)) seen.add(id)
  }
  return seen
}

/**
 * Once someone has left, takes off each plan the meals still to come made
 * with recipes nobody on it has in their library now: the recipes they took
 * with them, public ones too, off the household's plan and its members' own,
 * and the household's, off theirs. What was cooked stays in each plan's
 * history. Read and written through `db`, after the change to the
 * household, so each library is as that left it.
 */
async function dropMealsOutOfSight(
  householdId: number,
  leaverId: number,
  remaining: number[],
  now: Date,
  db: repository.Db,
) {
  const from = upcomingFrom(now)
  for (const plan of plansAfterLeaving(householdId, leaverId, remaining)) {
    const recipeIds = await mealPlans.findUpcomingRecipeIds(
      plan.scope,
      from,
      db,
    )
    const seen = await seenByAny(plan.people, recipeIds, db)
    const unseen = recipeIds.filter(id => !seen.has(id))
    if (unseen.length > 0) {
      await mealPlans.deleteUpcomingMeals(plan.scope, from, unseen, db)
    }
  }
}

/**
 * Takes someone out of the household: the person asking, who leaves it, or
 * another member, whom only its owner can remove. The member who joined
 * next earliest owns it once its owner leaves, and once its last member
 * leaves it's deleted, with its invitations, meal plan and shopping list.
 * Their notices about its plan are deleted, as they no longer see it; those
 * they made for others stay. They take their recipes with them, so the
 * meals still to come made with recipes the plans' people no longer have in
 * their library come off those plans, in the same change.
 */
export async function removeMember(
  userId: number,
  memberId: number,
  now = new Date(),
): Promise<HouseholdFailure | undefined> {
  const notFound = memberId === userId ? YOU_NOT_FOUND : MEMBER_NOT_FOUND
  const membership = await repository.findMembership(userId)
  if (!membership) return notFound

  const { householdId } = membership
  return repository.changeHousehold(householdId, async db => {
    const ids = await memberIds(householdId, db)
    if (!ids.includes(userId) || !ids.includes(memberId)) return notFound
    if (memberId !== userId && ownerOf(ids) !== userId) return NOT_OWNER

    await repository.removeMember(householdId, memberId, db)
    await noticeRepository.deleteNoticesOf(memberId, householdId, db)
    if (ids.length === 1) await repository.deleteHousehold(householdId, db)
    const remaining = ids.filter(id => id !== memberId)
    await dropMealsOutOfSight(householdId, memberId, remaining, now, db)
  })
}

const invitationMessage = (
  inviter: Named,
  householdName: string,
): PushMessage => ({
  title: 'Household invitation',
  body: `${firstName(inviter)} invited you to join ${householdName || 'their household'}`,
  url: '/household',
})

/**
 * Adds an invitation from a member to an address, or renews the one
 * waiting for it, in turn with other changes to the household. Gives the
 * notification to send for a new one.
 */
async function addOrRenewInvite(
  householdId: number,
  userId: number,
  email: string,
  now: Date,
  db: repository.Db,
): Promise<HouseholdFailure | { notification?: PushMessage }> {
  const household = await repository.findMembers(householdId, db)
  const members = household?.members ?? []
  const you = members.find(member => member.userId === userId)
  if (!household || !you) return NO_HOUSEHOLD

  // Members see each other, so saying one is a member gives nothing away
  const addressOf = (member: (typeof members)[number]) =>
    member.user.email.toLowerCase()
  if (addressOf(you) === email) return SELF_INVITE
  if (members.some(member => addressOf(member) === email)) return ALREADY_MEMBER

  const since = dayBefore(now)
  await repository.deleteExpired(householdId, now, since, db)
  const expiresAt = expiryFrom(now)
  // It's counted toward the limits once, when it was made, and its address
  // was notified then. One declined stays hidden from them, and isn't sent
  // again, so the household can't tell it was declined.
  if (await repository.renewInvite(householdId, email, now, expiresAt, db)) {
    return {}
  }

  const waiting = await repository.countInvites(householdId, now, db)
  if (members.length + waiting >= LIMITS.members) return FULL
  const sent = await repository.countSent(householdId, since, db)
  if (sent >= LIMITS.invitesPerDay) return INVITE_LIMIT
  // Counted for the sender too, wherever they sent them, so leaving a
  // household and making another doesn't let them send more
  const sentByYou = await repository.countSentBy(userId, since, db)
  if (sentByYou >= LIMITS.invitesPerDay) return SENDER_LIMIT

  await repository.addInvite(
    { householdId, email, invitedById: userId, expiresAt },
    db,
  )
  return { notification: invitationMessage(you.user, household.name) }
}

/**
 * Notifies whoever has an account at an address of an invitation to it.
 * It's run after the response, so how long that took doesn't say whether
 * anyone has the address.
 */
async function notifyInvited(email: string, notification: PushMessage) {
  if (!pushService.pushConfigured()) return
  try {
    const userIds = await repository.findUserIdsByEmail(email)
    await pushService.notify(userIds, notification)
  } catch (error) {
    console.error(
      'Notifying an invitation failed:',
      error instanceof Error ? error.message : error,
    )
  }
}

/**
 * Invites an address to the household someone is in. The household sees
 * the same whether or not anyone has the address, is in a household or was
 * invited before, and nothing about the address is looked up until after
 * the response.
 */
export async function invite(userId: number, email: string, now = new Date()) {
  const membership = await repository.findMembership(userId)
  if (!membership) return NO_HOUSEHOLD

  const { householdId } = membership
  const made = await repository.changeHousehold(householdId, db =>
    addOrRenewInvite(householdId, userId, email, now, db),
  )
  if ('error' in made) return made

  const { notification } = made
  if (notification) after(() => notifyInvited(email, notification))
  return withHousehold(userId)
}

/** Cancels one of the household's invitations: its owner's, or its sender's. */
export async function cancelInvite(
  userId: number,
  inviteId: number,
  now = new Date(),
): Promise<HouseholdFailure | undefined> {
  const membership = await repository.findMembership(userId)
  if (!membership) return INVITATION_NOT_FOUND

  const { householdId } = membership
  return repository.changeHousehold(householdId, async db => {
    const ids = await memberIds(householdId, db)
    const invite =
      ids.includes(userId) &&
      (await repository.findInvite(householdId, inviteId, now, db))
    if (!invite) return INVITATION_NOT_FOUND
    if (ownerOf(ids) !== userId && invite.invitedById !== userId) {
      return NOT_ALLOWED
    }

    await repository.deleteInvite(inviteId, db)
  })
}

/**
 * Joins the household an invitation to someone is from. Joins are decided
 * one at a time per household, so two accepting at once can't take it past
 * its limit. Its other members are notified after the response.
 */
export async function acceptInvitation(
  userId: number,
  inviteId: number,
  now = new Date(),
) {
  if (await repository.findMembership(userId)) return JOINING_WHILE_IN_ONE

  const account = await accountOf(userId)
  const invitation =
    account && (await repository.findInvitationTo(inviteId, account.email, now))
  if (!invitation) return INVITATION_NOT_FOUND

  const { householdId } = invitation
  const joined = await repository.changeHousehold(householdId, async db => {
    // Read again in turn: it may have been answered or cancelled, or the
    // household filled, while this waited
    if (
      !(await repository.findInvitationTo(inviteId, account.email, now, db))
    ) {
      return INVITATION_NOT_FOUND
    }
    const others = await memberIds(householdId, db)
    if (others.length >= LIMITS.members) return FULL_OF_MEMBERS
    // They may have joined or made another household meanwhile
    if (!(await repository.addMember(householdId, userId, db))) {
      return JOINING_WHILE_IN_ONE
    }

    await repository.deleteInvite(inviteId, db)
    return { others }
  })
  if ('error' in joined) return joined

  const notification: PushMessage = {
    title: 'New household member',
    body: `${firstName(account)} joined your household`,
    url: '/household',
  }
  after(() => pushService.notify(joined.others, notification))
  return withHousehold(userId)
}

/**
 * Declines an invitation to someone. Nobody is told, and the household
 * still sees it waiting until it expires, as it would for an address
 * without an account, so declining doesn't say that the address has one.
 */
export async function declineInvitation(
  userId: number,
  inviteId: number,
  now = new Date(),
): Promise<HouseholdFailure | undefined> {
  const account = await accountOf(userId)
  const declined =
    account &&
    (await repository.declineInvitationTo(inviteId, account.email, now))
  return declined ? undefined : INVITATION_NOT_FOUND
}

import type { Household, HouseholdMember, Invitation } from '@/schemas/types'

/** A member's name, or "A member" for someone without one. */
export const memberName = (member: HouseholdMember) =>
  member.name.trim() || 'A member'

/** Only the owner can remove anyone, and not themselves. */
export const removableMembers = (household: Household) =>
  household.youOwn ? household.members.filter(member => !member.you) : []

/**
 * What leaving means: for the owner, who'll own it next, the member who
 * joined earliest, or that it goes when they're the last one in it.
 */
export function leavingMessage(household: Household) {
  if (!household.youOwn) {
    return 'You won’t be in this household anymore. Someone in it can invite you again.'
  }
  const [next] = household.members
    .filter(member => !member.you)
    .toSorted((a, b) => a.joinedAt.localeCompare(b.joinedAt))
  if (!next) {
    return 'You’re the last one in it, so the household and its invitations will be deleted.'
  }
  return `You won’t be in this household anymore, and ${memberName(next)} will become its owner.`
}

/** Such as "Alex invited you to join The Smiths". */
export function invitationText({ from, household }: Invitation) {
  return `${from || 'Someone'} invited you to join ${household || 'their household'}`
}

import type { HouseholdMember } from '@/schemas/types'

/** The first word of a member's name, or "A member" when they have none. */
export const firstName = (member: HouseholdMember) =>
  member.name.trim().split(/\s+/, 1)[0] || 'A member'

// Such as "You have 2 invitations"
export const invitationsPhrase = (count: number) =>
  `You have ${count} ${count === 1 ? 'invitation' : 'invitations'}`

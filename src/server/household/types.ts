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

export type NewInvite = {
  householdId: number
  email: string
  invitedById: number
  expiresAt: Date
}

/** Someone whose name is shown: empty when their account has gone. */
export type Named = { name: string | null } | null | undefined

/**
 * Whose meal plan and shopping list a request is about: the person's own, or
 * their household's. Every planned meal and list belongs to exactly one.
 */
export type PlanScope =
  | { name: 'me'; userId: number }
  | { name: 'household'; userId: number; householdId: number }

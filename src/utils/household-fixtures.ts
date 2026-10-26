import type { HouseholdState } from '@/schemas/household-schema'

/** When the notices in a test's household state were read, as the API says. */
export const NOTICES_AT = '2026-10-26T12:00:00.000Z'

/**
 * What GET /api/household gives, for tests: no invitations or notices, and
 * the notices about plans on, as they are for a new account, unless `state`
 * says otherwise.
 */
export const householdState = (
  state: Partial<HouseholdState> = {},
): HouseholdState => ({
  invitations: [],
  notices: [],
  noticesAt: NOTICES_AT,
  planNotices: true,
  ...state,
})

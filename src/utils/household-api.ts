import type { Household, HouseholdState } from '@/schemas/household-schema'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// Sends a change to the API, throwing what went wrong when it's refused
async function send(
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  fallback: string,
  body?: object,
) {
  const response = await fetch(url, {
    method,
    credentials: 'include',
    ...(body && {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, fallback)
  return response
}

// The household a change gives back
async function householdFrom(response: Response): Promise<Household> {
  const data = await response.json()
  return data.household
}

/**
 * The signed-in person's household, if they're in one, invitations to them,
 * and their notices about its meal plan, with `noticesAt` to send back when
 * they're seen.
 */
export async function fetchHouseholdState(): Promise<HouseholdState> {
  const response = await fetch('/api/household', {
    credentials: 'include',
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(
      response,
      'Your household couldn’t be loaded. Refresh the page to try again.',
    )
  }
  return response.json()
}

/** Makes a household for the person, with a name or '' for none. */
export async function createHousehold(name: string): Promise<Household> {
  const response = await send(
    '/api/household',
    'POST',
    'Your household couldn’t be made. Try again.',
    { name },
  )
  return householdFrom(response)
}

/** Renames the person's household, or clears its name with ''. */
export async function renameHousehold(name: string): Promise<Household> {
  const response = await send(
    '/api/household',
    'PATCH',
    'That name couldn’t be saved. Try again.',
    { name },
  )
  return householdFrom(response)
}

/**
 * Takes someone out of the person's household: themselves, to leave it, or,
 * for its owner, another member.
 */
export async function removeMember(userId: number): Promise<void> {
  await send(
    `/api/household/members/${userId}`,
    'DELETE',
    'That didn’t work. Try again.',
  )
}

/** Invites an email address to the person's household. */
export async function inviteToHousehold(email: string): Promise<Household> {
  const response = await send(
    '/api/household/invites',
    'POST',
    'That invitation couldn’t be sent. Try again.',
    { email },
  )
  return householdFrom(response)
}

/** Cancels an invitation the household sent. */
export async function cancelInvite(id: number): Promise<void> {
  await send(
    `/api/household/invites/${id}`,
    'DELETE',
    'That invitation couldn’t be cancelled. Try again.',
  )
}

/** Joins the household an invitation is from, which it gives back. */
export async function acceptInvitation(id: number): Promise<Household> {
  const response = await send(
    `/api/invitations/${id}/accept`,
    'POST',
    'That invitation couldn’t be accepted. Try again.',
  )
  return householdFrom(response)
}

/** Turns an invitation down, without telling anyone. */
export async function declineInvitation(id: number): Promise<void> {
  await send(
    `/api/invitations/${id}/decline`,
    'POST',
    'That invitation couldn’t be declined. Try again.',
  )
}

/**
 * Marks these of the person's notices seen, but those changed since `at`,
 * the `noticesAt` they came with, so one more was added to stays new.
 */
export async function markNoticesSeen(
  ids: number[],
  at: string,
): Promise<void> {
  await send(
    '/api/household/notices/seen',
    'POST',
    'Those notifications couldn’t be marked as seen.',
    { ids, at },
  )
}

/** Turns on or off being told when someone plans meals for the household. */
export async function setPlanNotices(planNotices: boolean): Promise<void> {
  await send(
    '/api/household/notices',
    'PATCH',
    'That setting couldn’t be saved. Try again.',
    { planNotices },
  )
}

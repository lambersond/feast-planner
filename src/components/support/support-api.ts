import { OPEN_FAILED } from './constants'
import type { PortalReturn } from '@/constants/support'
import type { PortalRequest, SupportChoice } from '@/schemas/support-schema'
import type { StripePage, SupportState } from '@/schemas/types'

const SUPPORT = '/api/account/support'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// Asks for one of Stripe's pages for the person, from Feast Planner itself
async function stripePage(path: string, body: unknown) {
  const response = await fetch(`${SUPPORT}/${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {})
  if (!response?.ok) throw await failure(response, OPEN_FAILED)
  const { url }: StripePage = await response.json()
  return url
}

/** Whether, and at what tier, the person supports Feast Planner. */
export async function fetchSupport(): Promise<SupportState> {
  const response = await fetch(SUPPORT, { credentials: 'include' }).catch(
    () => {},
  )
  if (!response?.ok) {
    throw await failure(
      response,
      'Your support couldn’t be loaded. Refresh the page to try again.',
    )
  }
  return response.json()
}

/** The address of Stripe's page to pay for what the person chose. */
export const checkoutPage = (choice: SupportChoice) =>
  stripePage('checkout', choice)

/**
 * The address of Stripe's page to manage the person's support, which sends
 * them back to the page they opened it from.
 */
export const portalPage = (returnTo: PortalReturn) =>
  stripePage('portal', { returnTo } satisfies PortalRequest)

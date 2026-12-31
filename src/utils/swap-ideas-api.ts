import type { SwapIdeas, SwapIdeasRequest } from '@/schemas/types'

/** What's said when swap ideas can't be had and the API doesn't say why. */
export const SWAP_IDEAS_FAILED =
  'Feast Planner couldn’t get swap ideas just now. Try again.'

// What went wrong, in the API's words when it says
async function failure(response: Response | void) {
  const body = await response?.json().catch(() => {})
  return new Error(
    typeof body?.message === 'string' ? body.message : SWAP_IDEAS_FAILED,
  )
}

/**
 * Swap ideas from AI for a recipe, healthier or other options, for one of
 * its lines or the whole recipe, named as the page has them. The server
 * reads the recipe itself, by its id. Throws why there are none, in the
 * API's words when it says, as when the person has asked for as many as
 * they can today, or the lines have changed since the page loaded.
 */
export async function fetchSwapIdeas(
  recipeId: number,
  ask: SwapIdeasRequest,
): Promise<SwapIdeas> {
  const response = await fetch(`/api/recipe/${recipeId}/swap-ideas`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(ask),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response)
  return response.json()
}

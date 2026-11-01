import type { ShareLink } from '@/schemas/types'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// Sends a change to the API, throwing what went wrong when it's refused
async function send(url: string, method: 'POST' | 'DELETE', fallback: string) {
  const response = await fetch(url, { method, credentials: 'include' }).catch(
    () => {},
  )
  if (!response?.ok) throw await failure(response, fallback)
  return response
}

/**
 * The person's link to share a copy of a recipe: the one that still works,
 * or a new one.
 */
export async function fetchShareLink(recipeId: number): Promise<ShareLink> {
  const response = await send(
    `/api/recipe/${recipeId}/share`,
    'POST',
    'The link couldn’t be made. Try again.',
  )
  return response.json()
}

/** Stops the person's link to a recipe working, straight away. */
export async function stopShareLink(recipeId: number): Promise<void> {
  await send(
    `/api/recipe/${recipeId}/share`,
    'DELETE',
    'Sharing couldn’t be stopped. Try again.',
  )
}

/** Stops a link the person made working, straight away, from its page. */
export async function stopSharedLink(token: string): Promise<void> {
  await send(
    `/api/share/${token}`,
    'DELETE',
    'Sharing couldn’t be stopped. Try again.',
  )
}

/**
 * Adds a copy of the recipe a share link gives to the person's recipes, or
 * finds the one they added before, and gives its id.
 */
export async function addSharedCopy(token: string): Promise<number> {
  const response = await send(
    `/api/share/${token}`,
    'POST',
    'The recipe couldn’t be added. Try again.',
  )
  const { id } = await response.json()
  return id
}

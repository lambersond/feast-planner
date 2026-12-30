import type { SwapsNotSaved } from './types'
import type {
  PantryAdded,
  PantryDates,
  PantryPutBack,
  PantryState,
  RecipeNeeds,
  SwapToSave,
} from '@/schemas/types'

/** What's said when a change to the pantry fails and the API doesn't say why. */
export const PANTRY_NOT_SAVED = 'That couldn’t be saved. Try again.'

/** What's said when the pantry can't be loaded and the API doesn't say why. */
export const PANTRY_NOT_LOADED =
  'Your pantry couldn’t be loaded. Refresh the page to try again.'

/** What's said when recipes can't be counted against the pantry. */
export const PANTRY_NOT_CHECKED = 'Your pantry couldn’t be checked right now.'

// What the API said went wrong, when it said
const saidOf = async (response: Response | void) =>
  response?.json().catch(() => {})

// The API's words, when it gave them, or else `fallback`
const wordsOf = (said: { message?: unknown } | undefined, fallback: string) =>
  typeof said?.message === 'string' ? said.message : fallback

// What went wrong, in the API's words when it says, as when the pantry is
// full
async function failure(response: Response | void, fallback: string) {
  return new Error(wordsOf(await saidOf(response), fallback))
}

/**
 * The pantry the person uses, their household's when they're in one, from
 * A to Z, each thing with the key the shopping list gives a line of that
 * name. `today` is the browser's day, as only it knows the time zone.
 */
export async function fetchPantry(today: string): Promise<PantryState> {
  const response = await fetch(`/api/pantry?today=${today}`, {
    credentials: 'include',
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, PANTRY_NOT_LOADED)
  }
  return response.json()
}

/**
 * What each recipe in the person's library needs, the newest first, to
 * count against the pantry, as its things pair with the list's lines.
 * Nothing's kept of it offline, so without a connection it rejects.
 */
export async function fetchRecipeNeeds(): Promise<RecipeNeeds> {
  const response = await fetch('/api/pantry/recipe-needs', {
    credentials: 'include',
  }).catch(() => {})

  if (!response?.ok) {
    throw await failure(response, PANTRY_NOT_CHECKED)
  }
  return response.json()
}

/**
 * Adds things to the pantry, as the person named them, seen on the day
 * `seenOn`: today, or on Undo the day the thing put back had. Undo passes
 * the thing as `putBack`, to put it back as it was: always here, as salt
 * is, or not, and with its dates. Returns the pantry, with what was added
 * and what it had already. Without a connection, it rejects, as changing
 * the pantry needs one.
 */
export async function addToPantry(
  names: string[],
  seenOn: string,
  { always, storedOn, expiresOn }: PantryPutBack = {},
): Promise<PantryAdded> {
  // Named one by one, so a whole thing passed sends nothing else
  const body = { names, seenOn, always, storedOn, expiresOn }
  const response = await fetch('/api/pantry/items', {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, PANTRY_NOT_SAVED)
  return response.json()
}

/** Takes something out of the pantry. */
export async function removeFromPantry(id: number): Promise<void> {
  const response = await fetch(`/api/pantry/items/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  }).catch(() => {})

  // Already gone, as when someone else in the household took it out, is as
  // good as taken out
  if (!response?.ok && response?.status !== 404) {
    throw await failure(response, PANTRY_NOT_SAVED)
  }
}

// Changes things in the pantry at `url` as `change` says
async function patchPantry(url: string, change: object): Promise<void> {
  const response = await fetch(url, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(change),
  }).catch(() => {})

  if (!response?.ok) throw await failure(response, PANTRY_NOT_SAVED)
}

/**
 * Marks things in the pantry as the person said `today`, the browser's day,
 * that they still have them, so the meals that flagged them no longer do.
 */
export const stillHave = (ids: number[], today: string) =>
  patchPantry('/api/pantry/items', { ids, today })

/**
 * Marks something in the pantry always here, as salt is, so meals that use
 * it don't flag it, or not.
 */
export const setAlways = (id: number, always: boolean) =>
  patchPantry(`/api/pantry/items/${id}`, { always })

/**
 * Sets the days something in the pantry was stored and expires on, or no
 * expiry date without `expiresOn`. Named one by one, as for addToPantry.
 */
export const setDates = (id: number, { storedOn, expiresOn }: PantryDates) =>
  patchPantry(`/api/pantry/items/${id}`, { storedOn, expiresOn })

/**
 * Keeps these swaps for a recipe in the person's kitchen, in place of what
 * it kept for it: for each thing it needs, by its match, what they use
 * instead. None removes them all. Gives nothing once they're kept, or else
 * why not, in the API's words when it says, with the need whose box it's
 * about when it's one box's. Without a connection, they can't be saved.
 */
export async function saveSwaps(
  recipeId: number,
  swaps: SwapToSave[],
): Promise<SwapsNotSaved | undefined> {
  const response = await fetch(`/api/recipe/${recipeId}/swaps`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ swaps }),
  }).catch(() => {})
  if (response?.ok) return

  const said = await saidOf(response)
  const message = wordsOf(said, PANTRY_NOT_SAVED)
  return typeof said?.insteadOf === 'string'
    ? { message, insteadOf: said.insteadOf }
    : { message }
}

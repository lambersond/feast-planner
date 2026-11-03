import type { RelabelData } from '@/schemas/recipe-schema'
import type { RelabelCounts } from '@/schemas/types'

const LABELS = '/api/recipe/tags'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// The counts the API answers with, or what went wrong
async function countsFrom(
  response: Response | void,
  fallback: string,
): Promise<RelabelCounts> {
  if (!response?.ok) throw await failure(response, fallback)
  return response.json()
}

/**
 * What changing the labels would do, changing nothing: how many recipes
 * would change, and how many in the library would keep their labels.
 */
export async function previewRelabel({ from, to }: RelabelData) {
  const query = new URLSearchParams(from.map(label => ['from', label]))
  if (to !== undefined) query.set('to', to)
  const response = await fetch(`${LABELS}?${query}`, {
    credentials: 'include',
  }).catch(() => {})
  return countsFrom(response, 'The recipes couldn’t be counted. Try again.')
}

/**
 * Changes the labels on every recipe the person can edit, or removes them
 * without a label to change them to, and says how many changed.
 */
export async function relabelRecipes(change: RelabelData) {
  const response = await fetch(LABELS, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(change),
  }).catch(() => {})
  return countsFrom(response, 'The labels couldn’t be changed. Try again.')
}

import type { AddLabelsData, RelabelData } from '@/schemas/recipe-schema'
import type { AddLabelsCounts, RelabelCounts } from '@/schemas/types'

const LABELS = '/api/recipe/tags'
const ADD = '/api/recipe/tags/add'

// What went wrong, in the API's words when it says
async function failure(response: Response | void, fallback: string) {
  const body = await response?.json().catch(() => {})
  return new Error(typeof body?.message === 'string' ? body.message : fallback)
}

// The counts the API answers with, or what went wrong
async function countsFrom<Counts>(
  response: Response | void,
  fallback: string,
): Promise<Counts> {
  if (!response?.ok) throw await failure(response, fallback)
  return response.json()
}

const NOT_COUNTED = 'The recipes couldn’t be counted. Try again.'

// Asks the API what a change would do, changing nothing
async function count<Counts>(url: string) {
  const response = await fetch(url, { credentials: 'include' }).catch(() => {})
  return countsFrom<Counts>(response, NOT_COUNTED)
}

// Sends a change to the API, which says what it did
async function send<Counts>(
  url: string,
  method: 'PATCH' | 'POST',
  change: unknown,
  fallback: string,
) {
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(change),
  }).catch(() => {})
  return countsFrom<Counts>(response, fallback)
}

/**
 * What changing the labels would do, changing nothing: how many recipes
 * would change, and how many in the library would keep their labels.
 */
export function previewRelabel({ from, to }: RelabelData) {
  const query = new URLSearchParams(from.map(label => ['from', label]))
  if (to !== undefined) query.set('to', to)
  return count<RelabelCounts>(`${LABELS}?${query}`)
}

/**
 * Changes the labels on every recipe the person can edit, or removes them
 * without a label to change them to, and says how many changed.
 */
export function relabelRecipes(change: RelabelData) {
  return send<RelabelCounts>(
    LABELS,
    'PATCH',
    change,
    'The labels couldn’t be changed. Try again.',
  )
}

/**
 * What adding labels to recipes would do, changing nothing: how many would
 * get them, already have them, can't take them all, and would be left as
 * they are.
 */
export function previewAddLabels({ recipeIds, add }: AddLabelsData) {
  const query = new URLSearchParams([
    ...recipeIds.map(id => ['id', String(id)]),
    ...add.map(label => ['add', label]),
  ])
  return count<AddLabelsCounts>(`${ADD}?${query}`)
}

/** Adds labels to those of the recipes the person can edit, as many as fit. */
export function addLabels(change: AddLabelsData) {
  return send<AddLabelsCounts>(
    ADD,
    'POST',
    change,
    'The labels couldn’t be added. Try again.',
  )
}

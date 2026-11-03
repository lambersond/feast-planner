import { relabelSchema, type RelabelData } from '@/schemas/recipe-schema'
import { listOf } from '@/utils/list-of'
import { normalizeTag } from '@/utils/tags'
import type { LabelAction, LabelCount } from './types'

const quoted = (label: string) => `“${label}”`

/** How many recipes, such as "1 recipe" or "12 recipes". */
export const recipesPhrase = (count: number) =>
  `${count} ${count === 1 ? 'recipe' : 'recipes'}`

const byName = (a: string, b: string) => a.localeCompare(b)

/** Labels quoted and listed, such as "“main-dish” and “main dish”". */
export const labelsPhrase = (labels: string[]) =>
  listOf(labels.map(label => quoted(label)))

/** The labels A to Z. */
export const alphabetical = (labels: LabelCount[]) =>
  labels.toSorted((a, b) => byName(a.tag, b.tag))

/**
 * The labels to show for what's searched for: those with the words in them,
 * and the ones `ticked`, which stay in view. Every label when nothing is.
 */
export function findLabels(
  labels: LabelCount[],
  ticked: string[],
  searched: string,
) {
  const words = normalizeTag(searched)
  if (!words) return labels
  return labels.filter(({ tag }) => tag.includes(words) || ticked.includes(tag))
}

/** The labels picked once `label` is ticked or unticked, A to Z. */
export const togglePicked = (picked: string[], label: string) =>
  picked.includes(label)
    ? picked.filter(tag => tag !== label)
    : [...picked, label].toSorted(byName)

/** The labels to suggest changing them to: the ones not picked. */
export const otherLabels = (labels: LabelCount[], picked: string[]) =>
  labels.map(({ tag }) => tag).filter(tag => !picked.includes(tag))

/**
 * Why the labels picked can't be changed, such as there being none, as the
 * API would say, or nothing when they can be.
 */
export function pickedProblem(picked: string[]) {
  const parsed = relabelSchema.safeParse({ from: picked })
  return parsed.success ? undefined : parsed.error.issues[0].message
}

/**
 * The change to make, as the API takes it, or why it can't be made, as the
 * API would say: no label to change them to, or one of them.
 */
export function checkChange(
  picked: string[],
  action: LabelAction,
  target: string,
) {
  const to = action === 'change' ? target : undefined
  if (to !== undefined && !normalizeTag(to)) {
    return { problem: 'Enter the label to change them to' }
  }
  const parsed = relabelSchema.safeParse({ from: picked, to })
  return parsed.success
    ? { change: parsed.data }
    : { problem: parsed.error.issues[0].message }
}

/**
 * What the change does, such as "Change “main-dish” and “main dish” to
 * “dinner” on 12 recipes." or "Remove “quick” from 5 recipes.", or that no
 * recipe the person can edit has the labels.
 */
export function summaryOf({ from, to }: RelabelData, changed: number) {
  if (changed === 0) {
    return `No recipes you can edit have ${listOf(
      from.map(label => quoted(label)),
      'disjunction',
    )}.`
  }
  const labels = labelsPhrase(from)
  const recipes = recipesPhrase(changed)
  return to === undefined
    ? `Remove ${labels} from ${recipes}.`
    : `Change ${labels} to ${quoted(to)} on ${recipes}.`
}

/**
 * What's said of the recipes that keep their labels, as the person can't
 * edit them, or '' when there are none.
 */
export function keptNote(kept: number) {
  if (kept === 1) return '1 recipe saved from others keeps its labels.'
  return kept > 1 ? `${kept} recipes saved from others keep their labels.` : ''
}

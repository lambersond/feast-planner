import { MAX_PUBLIC_RECIPES } from '@/constants'
import type { ListNoun } from './types'

const countOf = (count: number, { one, many }: ListNoun) =>
  `${count} ${count === 1 ? one : many}`

export const limitOf = (limit: number, noun: ListNoun) =>
  `a recipe can have up to ${limit} ${noun.many}`

/** What adding rows did, for the list's status. */
export function addedMessage(
  added: number,
  leftOut: number,
  noun: ListNoun,
  limit: number,
) {
  if (added === 0 && leftOut === 0) return `No ${noun.many} to add.`
  const limited = limitOf(limit, noun)
  if (added === 0) return `No ${noun.many} were added, as ${limited}.`
  const message = `Added ${countOf(added, noun)}.`
  if (leftOut === 0) return message
  return `${message} ${leftOut} ${leftOut === 1 ? 'was' : 'were'} left out, as ${limited}.`
}

// Where the list's empty rows at the end start
export function startOfEmptyEnd<R>(rows: R[], isEmpty: (row: R) => boolean) {
  let start = rows.length
  while (start > 0 && isEmpty(rows[start - 1])) start -= 1
  return start
}

export const range = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => start + i)

/**
 * The section a row starts, to show its heading over it: the row's own,
 * when the row before is in another, or there's none before it.
 */
export function sectionStartedBy(
  rows: readonly { section?: string | null }[],
  index: number,
) {
  const { section } = rows[index]
  return section && section !== rows[index - 1]?.section ? section : undefined
}

/**
 * What a field keeps of its text when something's pasted into it, without
 * what's selected, which the paste replaces.
 */
export function textKept({
  value,
  selectionStart,
  selectionEnd,
}: HTMLInputElement | HTMLTextAreaElement) {
  const end = value.length
  return (
    value.slice(0, selectionStart ?? end) + value.slice(selectionEnd ?? end)
  )
}

/**
 * Whether the recipe can't be made public, as the person already has as
 * many public recipes as anyone may. One already public can stay so.
 */
export function isPublicLocked(isPublic: boolean, otherPublicRecipes: number) {
  const publicSlotsLeft = Math.max(MAX_PUBLIC_RECIPES - otherPublicRecipes, 0)
  return !isPublic && publicSlotsLeft === 0
}

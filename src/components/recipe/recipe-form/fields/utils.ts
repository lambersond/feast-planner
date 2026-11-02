import { MAX_PUBLIC_RECIPES } from '@/constants'
import type { ListNoun, RowMove, ScrollView, SectionedRow } from './types'

// How near the top or bottom of what a list scrolls in a row's dragged for
// it to scroll, and how far it then scrolls a frame at most, in pixels
const SCROLL_EDGE = 48
const SCROLL_STEP = 16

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
export function sectionStartedBy(rows: readonly SectionedRow[], index: number) {
  const { section } = rows[index]
  return section && section !== rows[index - 1]?.section ? section : undefined
}

/**
 * The section each row is shown in: its own, or for a row without one, that
 * of the heading above it.
 */
export function shownSections(rows: readonly SectionedRow[]) {
  let shown: string | undefined
  return rows.map(({ section }) => {
    shown = section || shown
    return shown
  })
}

// The row at `from` going to `to`, in `section`. The other rows are set to
// the sections they're shown in, so no heading is left without its rows, nor
// shown twice for one section.
function moveTo(
  rows: readonly SectionedRow[],
  from: number,
  to: number,
  section: string | undefined,
): RowMove {
  const shown = shownSections(rows)
  const sections = new Map<number, string | undefined>()
  for (const [index, row] of rows.entries()) {
    const now = index === from ? section : shown[index]
    if (now !== (row.section || undefined)) sections.set(index, now)
  }
  return { to, was: shown[from], section, sections }
}

/**
 * Moving a row one place up (-1) or down (1). In its section it swaps with
 * the row beside it; first or last in its section, it stays where it is and
 * goes past the heading, into the section on the other side. Nothing at the
 * list's ends.
 */
export function rowNudged(
  rows: readonly SectionedRow[],
  from: number,
  by: -1 | 1,
): RowMove | undefined {
  const next = from + by
  if (next < 0 || next >= rows.length) return
  const shown = shownSections(rows)
  const to = shown[next] === shown[from] ? next : from
  return moveTo(rows, from, to, shown[next])
}

/**
 * Dropping a row dragged from `from` in the gap before row `gap`, or after
 * the last at the list's length. It goes in the section of the row above
 * where it lands, or of the one below when it lands first. Nothing where it
 * started.
 */
export function rowDropped(
  rows: readonly SectionedRow[],
  from: number,
  gap: number,
): RowMove | undefined {
  if (gap === from || gap === from + 1) return
  const beside = gap > 0 ? gap - 1 : gap
  return moveTo(
    rows,
    from,
    gap > from ? gap - 1 : gap,
    shownSections(rows)[beside],
  )
}

/** What moving a row did, for the list's status. */
export function movedMessage(
  { one }: ListNoun,
  from: number,
  { to, was, section }: RowMove,
) {
  const moved = `${one[0].toUpperCase()}${one.slice(1)} ${from + 1} moved`
  if (to !== from) return `${moved} to ${one} ${to + 1}.`
  return section ? `${moved} into ${section}.` : `${moved} out of ${was}.`
}

/**
 * The gap a row dragged from `from` would drop in, with the pointer at `y`:
 * before the first other row whose middle is below it, or else after the
 * last. Nothing beside the row itself, where it would stay put.
 */
export function gapAt(middles: readonly number[], from: number, y: number) {
  const below = middles.findIndex(
    (middle, index) => index !== from && y < middle,
  )
  const gap = below === -1 ? middles.length : below
  return gap === from || gap === from + 1 ? undefined : gap
}

/**
 * How far to scroll a list a frame while a row's dragged at `y`: up near the
 * top of what's on screen of it, down near the bottom, and faster nearer the
 * edge or past it.
 */
export function edgeScroll({ top, bottom }: ScrollView, y: number) {
  const step = (into: number) =>
    Math.ceil((Math.min(into, SCROLL_EDGE) / SCROLL_EDGE) * SCROLL_STEP)
  if (y < top + SCROLL_EDGE) return -step(top + SCROLL_EDGE - y)
  if (y > bottom - SCROLL_EDGE) return step(y - (bottom - SCROLL_EDGE))
  return 0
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

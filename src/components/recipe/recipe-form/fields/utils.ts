import { MAX_PUBLIC_RECIPES, RECIPE_LIMITS } from '@/constants'
import { namesPhrase } from '@/utils/pantry-messages'
import type {
  AddState,
  LineWords,
  ListNoun,
  RowMove,
  RowSection,
  ScrollView,
  SectionChanges,
  SectionedRow,
} from './types'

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
 * Focuses the list's field named `name` straight away, as the form's
 * setFocus waits a moment, so a menu closing in the meantime would take
 * focus back to its button first.
 */
export function focusField(list: HTMLElement | null, name: string) {
  const fields = list?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input, textarea',
  )
  for (const field of fields ?? []) {
    if (field.name === name) field.focus()
  }
}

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

/**
 * Keys the sections of rows as a recipe has them, by name: rows in a row in
 * the same section are one. A row without one gets no key, so it's saved
 * without one, as a step every way to cook shares is, unless it's moved.
 */
export function withSectionKeys<R extends SectionedRow>(
  rows: readonly R[],
): (R & RowSection)[] {
  let count = 0
  return rows.map((row, index) => {
    if (!row.section) return row
    if (sectionStartedBy(rows, index)) count += 1
    return { ...row, sectionKey: `s${count}` }
  })
}

/**
 * The rows as their sections' keys, which the move rules and headings go by,
 * so sections are told apart whatever their names.
 */
export const sectionKeysOf = (rows: readonly RowSection[]): SectionedRow[] =>
  rows.map(({ sectionKey }) => ({ section: sectionKey }))

// Makes keys for new sections that no row has yet
function keyMaker(rows: readonly RowSection[]) {
  let last = Math.max(
    0,
    ...rows.map(({ sectionKey }) => Number(sectionKey?.slice(1)) || 0),
  )
  return () => {
    last += 1
    return `s${last}`
  }
}

// Where the section of the row at `index` ends, after its last row
function endOfSection(rows: readonly RowSection[], index: number) {
  const { sectionKey } = rows[index]
  let end = index + 1
  while (end < rows.length && rows[end].sectionKey === sectionKey) end += 1
  return end
}

// The rows from `start` to the end of its section, each then in `section`
function changesTo(
  rows: readonly RowSection[],
  start: number,
  section: RowSection,
): SectionChanges {
  const end = endOfSection(rows, start)
  return new Map(range(start, end - start).map(index => [index, section]))
}

/**
 * Starting a section at the row at `index`: it and the rest of its section
 * go in a new one, under a heading without a name yet.
 */
export const sectionStarted = (rows: readonly RowSection[], index: number) =>
  changesTo(rows, index, { section: '', sectionKey: keyMaker(rows)() })

/**
 * A heading's name, as it's typed, for the rest of its section's rows: those
 * after its first, at `index`, whose name is the heading's own field.
 */
export function sectionRenamed(
  rows: readonly RowSection[],
  index: number,
  section: string,
) {
  const changes = changesTo(rows, index, {
    section,
    sectionKey: rows[index].sectionKey,
  })
  changes.delete(index)
  return changes
}

/**
 * Removing the heading over the row at `index`: its rows join the section
 * above, or none when it's the first.
 */
export function headingRemoved(rows: readonly RowSection[], index: number) {
  const above = rows[index - 1]
  return changesTo(rows, index, {
    section: above?.section,
    sectionKey: above?.sectionKey,
  })
}

/** An empty section at the end of the list, for a new heading. */
export const sectionAdded = (rows: readonly RowSection[]): RowSection => ({
  section: '',
  sectionKey: keyMaker(rows)(),
})

/**
 * The sections the rows are in once a move worked out on their keys is
 * made, named as the sections they join are.
 */
export function sectionsMoved(
  rows: readonly RowSection[],
  { sections }: RowMove,
): SectionChanges {
  const names = new Map(rows.map(row => [row.sectionKey, row.section]))
  return new Map(
    [...sections].map(([index, sectionKey]) => [
      index,
      { section: sectionKey && names.get(sectionKey), sectionKey },
    ]),
  )
}

/** A section as a status names it: by its name, if it has one yet. */
export function sectionName(rows: readonly RowSection[], sectionKey?: string) {
  if (sectionKey === undefined) return
  const row = rows.find(row => row.sectionKey === sectionKey)
  return row?.section?.trim() || 'a section without a name'
}

/**
 * Rows read from text, added from a row in `from`, keyed by section: those
 * in its section, before any heading in the text, stay in it, and each
 * heading starts a new section.
 */
export function keyedLines<R extends SectionedRow>(
  lines: readonly R[],
  from: RowSection,
  rows: readonly RowSection[],
): (R & RowSection)[] {
  const nextKey = keyMaker(rows)
  let name = from.section || undefined
  let section: RowSection = from
  return lines.map(line => {
    if ((line.section || undefined) !== name) {
      name = line.section || undefined
      section = { section: name, sectionKey: nextKey() }
    }
    return { ...line, ...section }
  })
}

/**
 * Puts the sections right once rows read from text are added among the
 * others: a section the rows added split in two is two, the second with a
 * key of its own. A row without a section keeps none. Only the rows whose
 * section changes.
 */
export function sectionsTidied(rows: readonly RowSection[]): SectionChanges {
  const nextKey = keyMaker(rows)
  const seen = new Set<string>()
  const changes: SectionChanges = new Map()
  let section: RowSection = {}
  for (const [index, { sectionKey }] of rows.entries()) {
    if (!sectionKey) continue
    if (sectionKey !== rows[index - 1]?.sectionKey) {
      section = {
        section: rows[index].section,
        sectionKey: seen.has(sectionKey) ? nextKey() : sectionKey,
      }
      seen.add(sectionKey)
    }
    if (section.sectionKey !== sectionKey) changes.set(index, section)
  }
  return changes
}

/** What removing a heading did, its rows joining `joined`, for the status. */
export function headingRemovedMessage(
  { many }: ListNoun,
  joined: string | undefined,
) {
  return joined
    ? `Heading removed; its ${many} joined ${joined}.`
    : `Heading removed; its ${many} are in no section.`
}

// A row by where it is, to start a sentence with, like "Step 3"
const rowAt = (one: string, index: number) =>
  `${one[0].toUpperCase()}${one.slice(1)} ${index + 1}`

/** What moving a row did, for the list's status. */
export function movedMessage(
  { one }: ListNoun,
  from: number,
  { to, was, section }: RowMove,
) {
  const moved = `${rowAt(one, from)} moved`
  if (to !== from) return `${moved} to ${one} ${to + 1}.`
  return section ? `${moved} into ${section}.` : `${moved} out of ${was}.`
}

/**
 * What removing the row at `index` did, for the list's status: by its name,
 * as typed, or by where it was when it has none.
 */
export function removedMessage(
  { one }: ListNoun,
  index: number,
  name?: string,
) {
  const named = name?.trim()
  return named ? `Removed ${named}.` : `${rowAt(one, index)} removed.`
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

// Text as it's compared, without spaces at its ends
const trimmed = (text?: string) => text?.trim() ?? ''

/**
 * Whether a row's amount and name are those of the saved line, ignoring
 * spaces at their ends, so swap ideas asked of that line are for its words.
 * Not without a saved line, as for a row added since.
 */
export const sameAsSaved = (row: LineWords, saved?: LineWords) =>
  saved !== undefined &&
  trimmed(row.quantity) === trimmed(saved.quantity) &&
  trimmed(row.name) === trimmed(saved.name)

/**
 * Whether a row has room for another swap: fewer than a line can have,
 * counting its empty boxes too.
 */
export const hasRoomForSwap = (swaps: readonly string[]) =>
  swaps.length < RECIPE_LIMITS.swaps

/**
 * What a swap idea is to its row's swaps: added already, as the same words
 * ignoring case, or else to add while there's room for it.
 */
export function addState(use: string, swaps: readonly string[]): AddState {
  const words = use.toLocaleLowerCase('en')
  if (swaps.some(swap => trimmed(swap).toLocaleLowerCase('en') === words))
    return 'added'
  return hasRoomForSwap(swaps) ? 'add' : 'full'
}

/**
 * A row's swap ideas' heading, naming it mid-sentence, as "Swap ideas for
 * ground beef", or by its place while it has no name.
 */
export function ideasHeading(name: string | undefined, index: number) {
  const named = trimmed(name)
  const row = named ? namesPhrase([named]) : `ingredient ${index + 1}`
  return `Swap ideas for ${row}`
}

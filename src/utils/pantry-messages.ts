import { thingsPhrase } from './item-names'
import { listOf } from './list-of'
import {
  dateLabel,
  dayName,
  daysBetween,
  fromDateKey,
  shortDate,
  shortWeekday,
} from './meal-schedule'
import { expiryState, storedDay } from './pantry-items'
import type { PantryItem, PantryUse } from '@/schemas/types'

// What's said of changes to the pantry, on the pantry page and on the
// shopping list after a shop, so both say it alike

const CAPITAL = /^\p{Lu}$/u

// A name as it reads in the middle of a sentence: "rice" for "Rice", as the
// pantry keeps it, but one with capitals after the first, such as "BBQ
// sauce" or "Olive Oil", as it was written
function midSentence(name: string) {
  const [first = ''] = name
  const rest = name.slice(first.length)
  return rest === rest.toLocaleLowerCase('en')
    ? first.toLocaleLowerCase('en') + rest
    : name
}

// The same at the start of a sentence, with a capital, but "iPhone" as it is
function atStart(text: string) {
  const [first = '', second = ''] = text
  return CAPITAL.test(second)
    ? text
    : first.toLocaleUpperCase('en') + text.slice(first.length)
}

/**
 * Things named in the middle of a sentence, as the pantry says them: such
 * as "rice and cumin", or past a few "4 things". A name with capitals
 * after the first, as "BBQ sauce", keeps them.
 */
export const namesPhrase = (names: string[]) =>
  thingsPhrase(names.map(name => midSentence(name)))

/** The same at the start of a sentence, as "Rice and cumin". */
export const namesAtStart = (names: string[]) => atStart(namesPhrase(names))

/**
 * What to say once things are added: what was added, by name up to a few
 * and then by how many, and what the pantry had already, such as "Added
 * rice and cumin to your pantry. Olive oil was already there."
 */
export function addedMessage(added: string[], already: string[]) {
  const said: string[] = []
  if (added.length > 0) said.push(`Added ${namesPhrase(added)} to your pantry.`)
  if (already.length > 0) {
    const were = already.length === 1 ? 'was' : 'were'
    said.push(`${namesAtStart(already)} ${were} already there.`)
  }
  return said.join(' ')
}

/**
 * What the button that puts what's ticked in the pantry says: "Add 3 to
 * pantry", or with nothing ticked, "Add to pantry".
 */
export const addToPantryLabel = (count: number) =>
  count > 0 ? `Add ${count} to pantry` : 'Add to pantry'

/** What to say once something's taken out, as "Took rice out of your pantry." */
export const removedMessage = (name: string) =>
  `Took ${midSentence(name)} out of your pantry.`

// The day a meal was had, as "Tue" in the week up to today, and with its
// date before that, "Tue, Dec 15", as two Tuesdays can be meant
const dayHad = (day: string, today: string) =>
  daysBetween(day, today) < 7 ? shortWeekday(day) : dateLabel(day)

/**
 * The meals that used something since the pantry last had it said, the
 * latest first, as "Shakshuka on Tue" or "Omelette on Wed and Shakshuka on
 * Tue", for the pantry and the shopping list to ask about it alike.
 */
export const usesPhrase = (uses: PantryUse[], today: string) =>
  listOf(uses.map(({ title, day }) => `${title} on ${dayHad(day, today)}`))

// How many days either side of today a day is named without its year.
// About six months, so no two days that near share a month and day.
const NO_YEAR_DAYS = 182

// A day as "Jan 3", or "Jan 3, 2028" when it's further from `today`
function onDay(day: string, today: string) {
  return Math.abs(daysBetween(today, day)) <= NO_YEAR_DAYS
    ? shortDate(day)
    : `${shortDate(day)}, ${day.slice(0, 4)}`
}

// "Stored today", "Stored yesterday" or "Stored on Dec 20"
function storedText(day: string, today: string) {
  const daysAgo = daysBetween(day, today)
  if (daysAgo === 0) return 'Stored today'
  if (daysAgo === 1) return 'Stored yesterday'
  return `Stored on ${onDay(day, today)}`
}

// "Expires today", "Expires tomorrow" or "Expires on Monday", when it's
// soon to expire
function soonText(day: string, today: string) {
  const daysOff = daysBetween(today, day)
  if (daysOff === 0) return 'Expires today'
  if (daysOff === 1) return 'Expires tomorrow'
  return `Expires on ${dayName(day, fromDateKey(today))}`
}

/**
 * When something expired, once it has, on `today`, in the middle of a
 * sentence: "expired yesterday" or "expired on Dec 24", as in "Spinach
 * expired yesterday".
 */
export const expiredPhrase = (day: string, today: string) =>
  daysBetween(day, today) === 1
    ? 'expired yesterday'
    : `expired on ${onDay(day, today)}`

// The same on its own: "Expired yesterday" or "Expired on Dec 24"
const expiredText = (day: string, today: string) =>
  atStart(expiredPhrase(day, today))

/**
 * When something expires, on `today`: "Expires on Jan 3" when it's further
 * off, as "Expires tomorrow" when it's soon to, or as "Expired yesterday"
 * or "Expired on Dec 24" once it has, for the pantry and the shopping list
 * to say alike.
 */
export function expiryPhrase(expiresOn: string, today: string) {
  const state = expiryState(expiresOn, today)
  if (state === 'past') return expiredText(expiresOn, today)
  if (state === 'soon') return soonText(expiresOn, today)
  return `Expires on ${onDay(expiresOn, today)}`
}

/**
 * The one date a pantry row shows: when it expires, if it has an expiry
 * date (expiryPhrase), or else when it was stored, as "Stored today" or
 * "Stored on Dec 20". Nothing when the day it was stored isn't known.
 */
export function datesLine(
  item: Pick<PantryItem, 'storedOn' | 'expiresOn'>,
  today: string,
) {
  if (!item.storedOn) return ''
  if (item.expiresOn) return expiryPhrase(item.expiresOn, today)
  return storedText(storedDay(item, today), today)
}

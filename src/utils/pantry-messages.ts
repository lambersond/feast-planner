import { thingsPhrase } from './item-names'
import { listOf } from './list-of'
import { dateLabel, daysBetween, shortWeekday } from './meal-schedule'
import type { PantryUse } from '@/schemas/types'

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

// Such as "rice and cumin", or past a few "4 things"
const named = (names: string[]) =>
  thingsPhrase(names.map(name => midSentence(name)))

/**
 * What to say once things are added: what was added, by name up to a few
 * and then by how many, and what the pantry had already, such as "Added
 * rice and cumin to your pantry. Olive oil was already there."
 */
export function addedMessage(added: string[], already: string[]) {
  const said: string[] = []
  if (added.length > 0) said.push(`Added ${named(added)} to your pantry.`)
  if (already.length > 0) {
    const were = already.length === 1 ? 'was' : 'were'
    said.push(`${atStart(named(already))} ${were} already there.`)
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

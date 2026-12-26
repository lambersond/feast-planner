import { thingsPhrase } from '@/utils/item-names'
import type { ItemsChange } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { Household, PantryItem } from '@/schemas/types'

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

/** What to say once something's taken out, as "Took rice out of your pantry." */
export const removedMessage = (name: string) =>
  `Took ${midSentence(name)} out of your pantry.`

/**
 * Who else uses the pantry, "Shared with The Smiths.", when it's the
 * household's; nothing when it's the person's own.
 */
export const sharedWith = (
  scope: PlanScopeName,
  household: Pick<Household, 'displayName'> | undefined,
) =>
  scope === 'household' && household
    ? `Shared with ${household.displayName}.`
    : undefined

// From A to Z, as the API lists them
const byName = (a: PantryItem, b: PantryItem) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

/** Takes something out. */
export const without =
  (id: number): ItemsChange =>
  items =>
    items.filter(item => item.id !== id)

/** Puts something back in its place from A to Z, once. */
export const putBack =
  (item: PantryItem): ItemsChange =>
  items =>
    [...without(item.id)(items), item].toSorted(byName)

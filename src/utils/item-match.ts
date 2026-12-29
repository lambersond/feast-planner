import type { ShoppingListItem } from '@/schemas/types'

/**
 * What a line of a list, or a thing in the pantry, pairs by with the other:
 * its match, or its key on a copy made before matches came, as an older
 * tab's or the offline copy's. A match is made from the key, and is its own
 * match, so a key and a match pair only what pairs by key, as before
 * matches came, or by match, never anything else. Where only one side has
 * matches, as when a list saved offline before them meets a pantry loaded
 * after, a thing whose key isn't its match, as Kosher salt, pairs with less
 * until both load again: it shows to buy, and Put in pantry can offer it,
 * which the pantry then says it has.
 */
export const matchOf = ({
  key,
  match,
}: Pick<ShoppingListItem, 'key' | 'match'>) => match ?? key

/**
 * Things by what they pair by (matchOf), as At home pairs the pantry's
 * things with the lists' lines, each match with every thing that has it, as
 * Salt and Kosher salt both have `salt`. A match of '' says nothing of what
 * a thing is, so it pairs with nothing and isn't kept.
 */
export function byMatch<T extends Pick<ShoppingListItem, 'key' | 'match'>>(
  things: T[],
) {
  const kept = new Map<string, T[]>()
  for (const thing of things) {
    const match = matchOf(thing)
    if (match) kept.set(match, [...(kept.get(match) ?? []), thing])
  }
  return kept
}

// "Pepper" on its own
const PEPPER_ALONE = /^\s*pepper\s*$/i

/**
 * Whether a name is "Pepper" on its own, which the pantry reads as black
 * pepper, as pantries name it, while a list's line of that name, as a
 * recipe's "1 pepper, diced" makes, is a bell pepper.
 */
export const isPepperAlone = (name: string) => PEPPER_ALONE.test(name)

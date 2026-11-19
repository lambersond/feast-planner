// A first letter in lower case is made a capital, unless the next letter is
// a capital already, as in "iPhone charger"
const LOWER_CASE = /^\p{Ll}$/u
const UPPER_CASE = /^\p{Lu}$/u

/**
 * A name added to the shopping list as the list keeps it: spaced once,
 * without the full stop or other mark it ends with, as dictation adds, and
 * starting with a capital letter. Empty when nothing's left of it.
 */
export function tidyItemName(name: string) {
  const tidied = name
    .replaceAll(/\s+/g, ' ')
    .replace(/[\s!.?]+$/, '')
    .trim()
  const [first = '', second = ''] = tidied
  return LOWER_CASE.test(first) && !UPPER_CASE.test(second)
    ? first.toLocaleUpperCase('en') + tidied.slice(first.length)
    : tidied
}

/** Names that match ignoring case are the same thing, as "milk" is "Milk". */
export const itemNameKey = (name: string) => name.toLocaleLowerCase('en')

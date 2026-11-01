/**
 * Words as a list, such as "Soup, Salad, and Bread", or with `disjunction`
 * a choice, such as "soup or stew".
 */
export const listOf = (
  words: string[],
  type: Intl.ListFormatType = 'conjunction',
) => new Intl.ListFormat('en-US', { type }).format(words)

import type { RecipeInput } from '@/schemas/recipe-schema'

// A number and a fraction written as one character after it, as in 1½,
// which are split so the fraction reads as the number it is
const VULGAR_FRACTION = /(\d)(?=[\u00BC-\u00BE\u2150-\u215E])/g
// What a fraction written as one character breaks into: ½ is 1⁄2, with
// this slash rather than /
const FRACTION_SLASH = '\u2044'
// A whole number and a fraction, as in 1 1/2 or 1-1/2
const MIXED_NUMBER = /(\d+)[\s-]+(\d+)\/(\d+)/g
const WORD = /\d+(?:[./]\d+)?|[\p{L}\p{N}]+/gu
const FRACTION = /^(\d+)\/(\d+)$/

const rounded = (value: number) => String(Math.round(value * 1000) / 1000)

function withMixedNumbers(text: string) {
  return text.replaceAll(MIXED_NUMBER, (mixed, whole, top, bottom) =>
    Number(top) < Number(bottom)
      ? rounded(Number(whole) + Number(top) / Number(bottom))
      : mixed,
  )
}

// A word that's a number as its value, so 1/2, 0.5 and 0.50 are one word
function amountOf(word: string) {
  const fraction = FRACTION.exec(word)
  const value = fraction
    ? Number(fraction[1]) / Number(fraction[2])
    : Number(word)
  return Number.isFinite(value) ? rounded(value) : word
}

/**
 * Text as lower-case words without accents or punctuation, with amounts
 * written one way, so "1½", "1 1/2" and "1.5" are the same word.
 */
function wordsOf(text: string) {
  const plain = text
    .replaceAll(VULGAR_FRACTION, '$1 ')
    .normalize('NFKD')
    .replaceAll(/\p{M}/gu, '')
    .replaceAll(FRACTION_SLASH, '/')
    .toLowerCase()
  const words = withMixedNumbers(plain).match(WORD) ?? []
  return words.map(word => amountOf(word))
}

type Ingredient = RecipeInput['ingredients'][number]

// The ways an ingredient's line can read on its page: the importer drops
// the "of" in "2 cups of flour" when it splits off the amount
function linesOf({ quantity, name }: Ingredient) {
  const amount = wordsOf(quantity)
  const what = wordsOf(name)
  if (what.length === 0) return []
  if (amount.length === 0) return [what]
  return [
    [...amount, ...what],
    [...amount, 'of', ...what],
  ]
}

/**
 * Whether a page's text shows this whole recipe: its title's words, and
 * every one of its ingredient lines, steps and section headings, read as
 * words, however the page writes amounts and punctuation. What someone's
 * browser sent is reused for someone else only when their own page passes
 * this, so nothing a page was changed to say can reach them: not a line or
 * a step it added, a step it ended another way, nor a line with no words to
 * look for. A page that has changed since is read again, as it says now.
 */
export function pageMatches(recipe: RecipeInput, text: string) {
  const pageWords = wordsOf(text)
  const words = new Set(pageWords)
  const page = ` ${pageWords.join(' ')} `
  const shows = (ways: string[][]) =>
    ways.some(run => run.length > 0 && page.includes(` ${run.join(' ')} `))

  const { title, ingredients, steps } = recipe
  // Only the headings there are: most lines have none
  const headings = [...ingredients, ...steps].flatMap(({ section }) =>
    section ? [[wordsOf(section)]] : [],
  )
  const parts = [
    ...ingredients.map(line => linesOf(line)),
    ...steps.map(step => [wordsOf(step.text)]),
    ...headings,
  ]

  const titleWords = wordsOf(title)
  return (
    titleWords.length > 0 &&
    titleWords.every(word => words.has(word)) &&
    ingredients.length > 0 &&
    steps.length > 0 &&
    parts.every(ways => shows(ways))
  )
}

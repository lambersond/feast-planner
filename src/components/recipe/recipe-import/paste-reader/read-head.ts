import {
  isBlank,
  isChatLine,
  isHeadingLine,
  isRoleLine,
  isSignOff,
  isTitleWord,
  labelOf,
  leadless,
  listTitleOf,
  looksLikeTitle,
  saysNothing,
  strippedOf,
} from './line-kinds'
import type { HeadReading, MetaKey, PastedLine, RecipeLabels } from './types'

type FoundTitle = { title: string; index: number; guessed: boolean }

const NO_TITLE: FoundTitle = { title: '', index: -1, guessed: false }

// Punctuation a title's last word can carry: "Bread:", "Pie,"
const WORD_END = /[,:;.!?]+$/

const isLabel = (line: PastedLine) => labelOf(line) !== undefined

/**
 * The first label of each kind in some lines. A source is never kept, nor
 * a label that says there's nothing, as "Labels: None" does.
 */
export function labelsOf(
  lines: PastedLine[],
  keys?: Set<MetaKey>,
): RecipeLabels {
  const labels: RecipeLabels = {}
  for (const line of lines) {
    const label = labelOf(line)
    if (
      !label ||
      label.key === 'source' ||
      saysNothing(label.value) ||
      (keys && !keys.has(label.key))
    ) {
      continue
    }
    labels[label.key] ??= label.value
  }
  return labels
}

// The words of a title in a row, in Title Case, with small words inside it
function titleRun(words: string[]) {
  const run: string[] = []
  for (const word of words) {
    const bare = word.replace(WORD_END, '')
    if (!bare || !isTitleWord(bare, run.length > 0)) break
    run.push(bare)
    if (bare !== word) break
  }
  while (run.length > 0 && !isTitleWord(run.at(-1)!, false)) run.pop()
  return run
}

/**
 * The Title Case words before "recipe", or after "recipe for", in a chat
 * line: "Here's a simple and delicious Chicken Stir-Fry recipe" or "Here's
 * a classic recipe for Banana Bread:".
 */
export function titleAroundRecipe(text: string) {
  const words = text.split(' ').filter(Boolean)
  const at = words.findIndex(word => /^recipes?\b/i.test(word))
  if (at === -1) return ''
  const after =
    words[at + 1]?.toLowerCase() === 'for' ? titleRun(words.slice(at + 2)) : []
  if (after.length > 0) return after.join(' ')
  return titleRun(words.slice(0, at).toReversed()).toReversed().join(' ')
}

// A chat line's title: a span in bold in it, or Title Case around "recipe"
function chatTitle(line: PastedLine) {
  const span = line.boldSpans
    .map(text => text.replace(WORD_END, ''))
    .find(text => looksLikeTitle(text))
  return span ?? titleAroundRecipe(leadless(line.text))
}

const isTitleHeading = (line: PastedLine) =>
  isHeadingLine(line) &&
  !isLabel(line) &&
  !listTitleOf(line) &&
  !isChatLine(line)

const isGuessable = (line: PastedLine) =>
  !isBlank(line) &&
  !line.rule &&
  !line.long &&
  !isLabel(line) &&
  !isChatLine(line) &&
  !listTitleOf(line) &&
  looksLikeTitle(strippedOf(line.text))

/**
 * A recipe's title, the first of: its Title label, its first heading, a
 * chat line's span in bold or the Title Case words around "recipe" in it,
 * or else a line in Title Case nearest above its ingredients, which is a
 * guess (R11).
 */
function titleOf(head: PastedLine[], labels: RecipeLabels): FoundTitle {
  if (labels.title) {
    const index = head.findIndex(line => labelOf(line)?.key === 'title')
    return { title: labels.title, index, guessed: false }
  }

  const heading = head.findIndex(line => isTitleHeading(line))
  if (heading !== -1) {
    const title = strippedOf(head[heading].text)
    return { title, index: heading, guessed: false }
  }

  for (const [index, line] of head.entries()) {
    if (!isChatLine(line)) continue
    const title = chatTitle(line)
    if (title) return { title, index, guessed: false }
  }

  const guessed = head.findLastIndex(line => isGuessable(line))
  return guessed === -1
    ? NO_TITLE
    : { title: strippedOf(head[guessed].text), index: guessed, guessed: true }
}

// A line that says something about the recipe, rather than chat, a label,
// a heading or a list's title
const describes = (line: PastedLine) =>
  !isBlank(line) &&
  !line.rule &&
  !line.long &&
  !isLabel(line) &&
  !isChatLine(line) &&
  !isSignOff(line) &&
  !isHeadingLine(line) &&
  !listTitleOf(line)

/**
 * What a recipe's head says: its title, its description, which is its
 * Description label or else the lines after the title that describe it,
 * and its labels (R11). A line that only repeats the title, after a chat
 * line named it, isn't description, and in a copied chat, only the last
 * message is read.
 */
export function readHead(lines: PastedLine[]): HeadReading {
  // In a copied chat, what was said before the last message isn't the recipe's
  const head = lines.slice(lines.findLastIndex(line => isRoleLine(line)) + 1)
  const labels = labelsOf(head)
  const { title, index, guessed } = titleOf(head, labels)
  const repeatsTitle = (line: PastedLine) =>
    strippedOf(line.text).toLowerCase() === title.toLowerCase()
  const description =
    labels.description ??
    head
      .slice(index + 1)
      .filter(line => describes(line) && !repeatsTitle(line))
      .map(line => leadless(line.text))
      .join(' ')
  return { title, guessed, description, labels }
}

import { parseIngredient } from './parse-ingredient'

/** A line of a recipe's list, with the group it's in, like "For the sauce". */
export type ListLine = {
  text: string
  section?: string
}

/** An ingredient read from a line, as the recipe form holds one. */
export type IngredientRow = {
  quantity: string
  name: string
  section?: string | null
}

/** A step read from a line, as the recipe form holds one. */
export type StepRow = {
  text: string
  section?: string | null
}

// "For the sauce", "To serve" or "For the garlic butter", as a heading
const FOR_OR_TO = /^(?:for|to)\s+(?:the\s+)?[a-z][\w\s&,'-]*$/i

/**
 * Recognizes group headings that some sites put in the ingredient list, like
 * `For the sauce:`, `FOR THE MARINADE` or `To serve`. A line in capitals is
 * one only where `capitals` says capitals set a line apart.
 */
export function isIngredientHeading(line: string, capitals = true) {
  if (/\d/.test(line) || line.length > 60) return false
  return (
    line.endsWith(':') ||
    FOR_OR_TO.test(line) ||
    (capitals && /[A-Z]{3}/.test(line) && line === line.toUpperCase())
  )
}

type MaybeHeading = { text: string; heading: boolean }

/**
 * Puts each line in the section its heading before it starts. With
 * `keepLoneHeadings`, a heading no line follows stays as a line, since it
 * likely wasn't one, rather than being dropped.
 */
function sectionsOf(
  lines: MaybeHeading[],
  keepLoneHeadings: boolean,
): ListLine[] {
  const grouped: ListLine[] = []
  let section: string | undefined

  for (const [index, { text, heading }] of lines.entries()) {
    const next = lines[index + 1]
    const leadsLines = next !== undefined && !next.heading
    if (heading && (leadsLines || !keepLoneHeadings)) {
      section = text.replace(/:$/, '').trim()
      continue
    }
    grouped.push(section ? { text, section } : { text })
  }

  return grouped
}

/** Turns heading lines in an ingredient list into sections for what follows. */
export function groupIngredients(lines: string[]): ListLine[] {
  return sectionsOf(
    lines.map(text => ({ text, heading: isIngredientHeading(text) })),
    false,
  )
}

/**
 * Splits "1. Do this. 2. Do that." on its own numbering when the numbers
 * count up. The leading "1." may already have been removed, so the sequence
 * can also start at 2.
 */
function splitNumbered(text: string): string[] {
  const markers = [...text.matchAll(/(?<!\d)(\d{1,2})\.\s*(?=[A-Z])/g)]
  const start = Number(markers[0]?.[1])
  const counts = markers.map(match => Number(match[1]))
  if (
    markers.length < 2 ||
    (start !== 1 && start !== 2) ||
    counts.some((count, i) => count !== start + i)
  ) {
    return []
  }

  const parts = [text.slice(0, markers[0].index)]
  for (const [i, match] of markers.entries()) {
    parts.push(text.slice(match.index + match[0].length, markers[i + 1]?.index))
  }
  return parts.map(part => part.trim()).filter(Boolean)
}

/** Splits sentences glued together when paragraphs lost their spacing. */
function splitGlued(text: string): string[] {
  return text
    .split(/(?<=[\da-z)][.!?])(?=[A-Z][a-z])/)
    .map(part => part.trim())
    .filter(Boolean)
}

/**
 * Some sites put a whole method into one step. When that happens, split it
 * back up on its own numbering, or on paragraph boundaries if it's long.
 */
export function resplitSteps(steps: ListLine[]): ListLine[] {
  if (steps.length !== 1) return steps

  const [{ text, section }] = steps
  const numbered = splitNumbered(text)
  const parts =
    numbered.length > 1 || text.length < 300 ? numbered : splitGlued(text)

  return parts.length > 1 ? parts.map(part => ({ text: part, section })) : steps
}

// What people put before each line of a list, typed or copied from a page,
// a PDF, a document or Markdown: dashes, "•", "●", "◦", "▪", "■", "➤", "✓",
// a checkbox, "[ ]" or "[x]", or the "o" or "§" and tab of Word's nested
// lists. U+FE0F after one makes it an emoji, as in "✔️".
const BULLETS = String.raw`(?:[-*+]\s*)?\[[ xX]\]|(?:[\p{Pd}•·*▢☐●○◦▪▫■□◆◇►▸‣⁃➤➢→✓✔☑✅]\uFE0F?)+|[o§](?=\t)`

// A bullet, or a list's "1." and "1)". Not the 1 of "1 cup", nor of "1.5 cups".
const BULLET = new RegExp(String.raw`^(?:${BULLETS}|\d{1,3}[.)](?!\d))\s*`, 'u')

// A step's own number, as in "1.", "2)" or "Step 3:", or a bullet
const STEP_MARK = new RegExp(
  String.raw`^(?:step\s*\d+\s*[.:)\p{Pd}]?|\d{1,3}[.):](?!\d)|${BULLETS})\s*`,
  'iu',
)

// Markdown's "## " before a heading
const MARKDOWN_HEADING = /^#{1,6}\s+/

// Markdown's bold around a whole line: "**For the sauce:**" or "__Sauce__:"
const BOLD_LINE = /^(\*\*|__)((?:(?!\1).)+)\1(:?)$/

// The title a list is often copied with, like "Ingredients" or "Method:"
const LIST_TITLE =
  /^(?:ingredients|instructions|directions|method|steps|preparation)\s*:?$/i

function linesOf(text: string) {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
}

// Without Markdown's "## " before the line and "**" around it
const unmarked = (line: string) =>
  line.replace(MARKDOWN_HEADING, '').replace(BOLD_LINE, '$2$3').trim()

// Without its bullet or number either, nor bold after it: "- **Sauce**"
const unbulleted = (line: string, mark: RegExp) =>
  unmarked(unmarked(line).replace(mark, ''))

/** A line of an ingredient list without its bullet, list number or Markdown. */
export const ingredientLineOf = (line: string) =>
  unbulleted(line.trim(), BULLET)

/** A step without its own number ("1.", "Step 2:"), bullet or Markdown. */
export const stepLineOf = (line: string) => unbulleted(line.trim(), STEP_MARK)

/** Whether a line is a list's own title, like "Ingredients" or "Method:". */
export const isListTitle = (line: string) => LIST_TITLE.test(line)

// Markdown's "## Sauce" and "**Sauce**", though not "**2 eggs**", an
// ingredient in bold
function isMarkdownHeading(line: string) {
  if (/\d/.test(line)) return false
  return (
    MARKDOWN_HEADING.test(line) ||
    BOLD_LINE.test(line) ||
    BOLD_LINE.test(line.replace(BULLET, ''))
  )
}

/** Whether text has more than one line with something on it. */
export function hasSeveralLines(text: string) {
  return linesOf(text).length > 1
}

/**
 * Reads ingredients typed or pasted one a line, splitting each into its
 * amount and name. Headings such as "For the sauce:" group the lines after
 * them, and lines before any heading go in `section`, the group they're
 * added to. Bullets, list numbers, the list's own title and empty lines are
 * left out.
 */
export function ingredientsFromText(
  text: string,
  section?: string | null,
): IngredientRow[] {
  const lines = linesOf(text)
    .map(line => ({
      text: unbulleted(line, BULLET),
      marked: isMarkdownHeading(line),
    }))
    .filter(line => line.text && !LIST_TITLE.test(line.text))
  // A list typed all in capitals, from an old card or with Caps Lock on, has
  // no headings in capitals: those lines are its ingredients
  const capitals = lines.some(line => /\p{Ll}/u.test(line.text))

  const grouped = sectionsOf(
    lines.map(line => ({
      text: line.text,
      heading: line.marked || isIngredientHeading(line.text, capitals),
    })),
    true,
  )
  return grouped.map(line => ({
    ...parseIngredient(line.text),
    section: line.section ?? section,
  }))
}

/**
 * Reads steps typed or pasted one a line, without their own numbers or
 * bullets, or the list's own title. A method pasted as a single paragraph,
 * numbered as it goes ("1. Heat the oven. 2. Mix…"), is split on its
 * numbers.
 */
export function stepsFromText(
  text: string,
  section?: string | null,
): StepRow[] {
  const lines = linesOf(text)
    .map(line => unmarked(line))
    .filter(line => line && !LIST_TITLE.test(line))
  // Split before the numbers go, as they're what it's split on
  const parts =
    lines.length === 1
      ? resplitSteps([{ text: lines[0] }]).map(step => step.text)
      : lines

  return parts
    .map(part => unbulleted(part, STEP_MARK))
    .filter(Boolean)
    .map(step => ({ text: step, section }))
}

import { isMethodHeading, methodLabelOf } from '@/utils/cooking-methods'
import {
  isListTitle,
  isStepHeadingLine,
  stepLineOf,
} from '@/utils/recipe-lines'
import type { ExtractedStep } from './types'

// Found in the page's text: at least this share of the steps, or the text
// isn't this recipe's, or has only some of it
const MIN_FOUND = 0.9

// How much of a step's start finds it where the page shows it differently
// further on, as with a tip after it or a word changed
const STEP_START = 60

// A heading is a line or two, as a way to cook and a part of it, and the
// steps after it take the last
const MAX_HEADING_LINES = 2

// The titles a card gives all its steps, rather than a section of them,
// that a list's title ("Instructions", "Method:") isn't: "How to make it",
// "Cooking directions", "Procedure"
const STEPS_TITLE = new RegExp(
  String.raw`^(?:${[
    String.raw`(?:recipe|cooking)\s+(?:instructions|directions|method|steps)`,
    'procedure',
    String.raw`how\s+to\s+make(?:\s+(?:it|this|them))?`,
  ].join('|')})\s*:?$`,
  'i',
)

// What an ad puts between a card's steps, which isn't the card's own:
// "Advertisement", "Sponsored", "Continue reading below"
const AD_LINE = new RegExp(
  `^(?:${[
    'advertisements?',
    'ads?',
    String.raw`sponsored(?:\s+content)?`,
    String.raw`(?:(?:story|article)\s+)?continues\s+below(?:\s+advertisement)?`,
    String.raw`continue\s+reading\s+below`,
    String.raw`scroll\s+to\s+continue`,
    String.raw`report\s+this\s+ad`,
  ].join('|')})$`,
  'i',
)

// A step's number on a line of its own, as some cards show them: "3"
const LONE_NUMBER = /^\d{1,3}$/

// The line fitText and the extension put where they cut a long page's text
// to its start and its end: what was between, the card perhaps, is gone
const CUT_LINE = '…'

/** A line's text with its spaces, of whatever kind, as one space. */
const lineOf = (text: string) => text.replaceAll(/\s+/g, ' ').trim()

/**
 * Text as it's searched: without case, and with one kind of quote and of
 * dash, as a page's own text often has curly quotes and dashes where its
 * markup has straight ones.
 */
const searchable = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[‘’‚‛′]/g, "'")
    .replaceAll(/[“”„‟″]/g, '"')
    .replaceAll(/[\u2010-\u2015]/g, '-')

/** A step as it's found: searchable, without a full stop at its end. */
const comparable = (text: string) =>
  searchable(lineOf(text)).replace(/\s*\.$/, '')

const isWordCharacter = (character = '') => /[\p{L}\p{N}]/u.test(character)

/**
 * The page's text a line at a time, as written and as it's searched, with
 * where each line starts in what's searched.
 */
function pageLinesOf(text: string) {
  const lines = text
    .split('\n')
    .map(line => lineOf(line))
    .filter(Boolean)
  const searched = lines.map(line => searchable(line))
  const starts: number[] = []
  let at = 0
  for (const line of searched) {
    starts.push(at)
    at += line.length + 1
  }
  return { lines, searched: searched.join('\n'), starts }
}

type PageLines = ReturnType<typeof pageLinesOf>

/** The line of the page's text a place in what's searched is on. */
function lineAt(page: PageLines, place: number) {
  // Halving the lines it could be on, as a step can be in many places
  let low = 0
  let high = page.starts.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (page.starts[middle] <= place) low = middle
    else high = middle - 1
  }
  return low
}

/**
 * Where a step's text is in the page's, as words of their own: not "serve"
 * in "reserve". A step's start found on its own can end mid-word.
 */
function placesOf(searched: string, needle: string, whole: boolean) {
  const places: number[] = []
  if (!needle) return places
  for (
    let at = searched.indexOf(needle);
    at !== -1;
    at = searched.indexOf(needle, at + 1)
  ) {
    const after = searched[at + needle.length]
    if (
      !isWordCharacter(searched[at - 1]) &&
      !(whole && isWordCharacter(after))
    ) {
      places.push(at)
    }
  }
  return places
}

/** Where a step is in the page's text: what found it, and its places. */
type Found = { step: number; length: number; places: number[]; at: number }

/**
 * Finds each step in the page's text, in order: as a whole, or by its
 * start, after the step before it, so a step a recipe repeats, as each way
 * to cook it can, finds its own place. Only places `isPlace` allows count.
 * `undefined` when a step is only before the one before it, so the steps
 * aren't in the page's order.
 */
function findSteps(
  steps: ExtractedStep[],
  searched: string,
  isPlace: (place: number) => boolean,
) {
  const placesFor = (needle: string, whole: boolean) =>
    placesOf(searched, needle, whole).filter(place => isPlace(place))
  const found: Found[] = []
  let from = 0
  for (const [step, { text }] of steps.entries()) {
    const whole = comparable(text)
    const start = whole.slice(0, STEP_START).trim()
    const ways = [
      { needle: whole, places: placesFor(whole, true) },
      ...(start.length < whole.length
        ? [{ needle: start, places: placesFor(start, false) }]
        : []),
    ]
    const next = ways
      .map(way => ({ ...way, at: way.places.find(place => place >= from) }))
      .find(way => way.at !== undefined)
    if (next?.at === undefined) {
      if (ways.some(way => way.places.length > 0)) return
      continue
    }
    found.push({
      step,
      length: next.needle.length,
      places: next.places,
      at: next.at,
    })
    from = next.at + next.needle.length
  }
  return found
}

/**
 * Moves each step found to its last place before the next, from the last
 * step's last place on, as a recipe card, which comes after a post that
 * may repeat its steps, has them.
 */
function latestPlaces(found: Found[], length: number) {
  let until = length
  for (const match of found.toReversed()) {
    match.at =
      match.places.findLast(place => place + match.length <= until) ?? match.at
    until = match.at
  }
}

// What's never a heading between steps: a sentence, the steps' title,
// "Instructions", or a step's own text
const isNeverHeading = (line: string, stepTexts: Set<string>) =>
  /[.!?…]$/.test(line) ||
  isListTitle(line) ||
  STEPS_TITLE.test(line) ||
  stepTexts.has(comparable(line))

// A way to cook ("Stove Top:", "For the slow cooker"), or a heading as Add
// several reads one ("For the sauce:", "TO SERVE")
const readsAsHeading = (line: string) =>
  isMethodHeading(line) || isStepHeadingLine(line)

/**
 * Whether a line between steps is a heading for those after it: one that
 * reads as one, without digits, and isn't a step with a way's label.
 */
function isHeadingLine(raw: string, stepTexts: Set<string>) {
  if (/\d/.test(raw)) return false
  const line = stepLineOf(raw)
  return (
    !isNeverHeading(line, stepTexts) &&
    !methodLabelOf(line) &&
    readsAsHeading(line)
  )
}

/**
 * Whether a line between steps reads as a heading, or would without its
 * digits, as "Instant Pot (6 quart):" and "Oven at 200C:" would, or with a
 * way's label before more words, as "Slow cooker: low and slow": one that
 * likely starts another way or part, so the steps after it aren't in the
 * section before it, whether or not it's taken as theirs.
 */
function looksLikeHeading(raw: string, stepTexts: Set<string>) {
  const line = stepLineOf(raw)
  return (
    !isNeverHeading(line, stepTexts) &&
    (readsAsHeading(line) || readsAsHeading(line.replaceAll(/\d+/g, '').trim()))
  )
}

// The lines that say something between two places in the text: not a
// lone bullet or step number ("-", "Step 3", "3"), nor an ad
function linesBetween(page: PageLines, from: number, to: number) {
  return page.lines.slice(from, to).filter(line => {
    const bare = stepLineOf(line)
    return bare && !LONE_NUMBER.test(bare) && !AD_LINE.test(bare)
  })
}

// A section's name, as written, without a list's bullet or a colon
const sectionName = (line: string) =>
  stepLineOf(line).replace(/\s*:$/, '').trim()

/**
 * The section of each step from the headings between the steps where
 * they're found: a line or two between one and the next that are all
 * headings make the last of them the section of the steps from there to
 * the next heading, and before the first step, only the line just before
 * it can be one. `undefined` when a line between steps looks like a
 * heading that isn't taken, so the section before it would run on into
 * another way's steps, or when there's no heading, or only one over all of
 * them.
 */
function sectionsAt(
  found: Found[],
  page: PageLines,
  stepTexts: Set<string>,
  count: number,
) {
  const sections = new Map<number, string>()
  const [first] = found
  const before = linesBetween(page, 0, lineAt(page, first.at)).at(-1)
  if (before && isHeadingLine(before, stepTexts)) {
    sections.set(first.step, sectionName(before))
  }
  for (const [index, match] of found.slice(1).entries()) {
    const previous = found[index]
    const between = linesBetween(
      page,
      lineAt(page, previous.at + previous.length - 1) + 1,
      lineAt(page, match.at),
    )
    const heading = between.at(-1)
    // A step that isn't found, next to a heading, could be on either side
    const next = match.step === previous.step + 1
    if (
      heading &&
      next &&
      between.length <= MAX_HEADING_LINES &&
      between.every(line => isHeadingLine(line, stepTexts))
    ) {
      sections.set(match.step, sectionName(heading))
    } else if (between.some(line => looksLikeHeading(line, stepTexts))) {
      return
    }
  }
  // A heading over every step is the list's title in other words, as "How
  // To Make Baked Pork Tenderloin" is, and puts no steps apart
  const [start] = sections.keys()
  if (start === undefined || (sections.size === 1 && start === first.step)) {
    return
  }

  let section: string | undefined
  return Array.from({ length: count }, (_, index) => {
    section = sections.get(index) ?? section
    return section
  })
}

/**
 * Sections for steps from the headings a page's recipe card shows between
 * them, which its markup leaves out, as Mediavine's cards do: "Stove Top:"
 * and "Instant Pot:" above each way to cook it. Steps with no section are
 * found in the page's text, in order, in the last copy of them there, as a
 * card after a post that repeats them has them, and take their sections
 * from the headings between them. Steps are left as they are when they
 * already have a section, when the text doesn't have most of them in
 * order, when one heading would head all of them, and when the text was
 * cut after them or has another copy of them that would put them in other
 * sections, as either could be the card's.
 */
export function headingsFromText<S extends ExtractedStep>(
  steps: S[],
  text: string,
): S[] {
  if (steps.length === 0 || steps.some(step => step.section)) return steps

  const page = pageLinesOf(text)
  const stepTexts = new Set(steps.map(step => comparable(step.text)))
  // A step is never in a heading, as "Serve" is in "TO SERVE"
  const headingLines: boolean[] = []
  const isPlace = (place: number) => {
    const line = lineAt(page, place)
    headingLines[line] ??= isHeadingLine(page.lines[line], stepTexts)
    return !headingLines[line]
  }
  // The steps in this much of the text, each at its last place there, if
  // most of them are there in order
  const copyIn = (searched: string) => {
    const found = findSteps(steps, searched, isPlace)
    if (!found || found.length < steps.length * MIN_FOUND) return
    latestPlaces(found, searched.length)
    return found
  }

  const last = copyIn(page.searched)
  if (!last) return steps
  const after = lineAt(page, last.at(-1)?.at ?? 0) + 1
  if (page.lines.slice(after).includes(CUT_LINE)) return steps

  const sections = sectionsAt(last, page, stepTexts, steps.length)
  if (!sections) return steps
  // A copy before it, as a post before its card has, or a card before a
  // post's step-by-step photos
  const earlier = copyIn(page.searched.slice(0, last[0].at))
  if (earlier) {
    const other = sectionsAt(earlier, page, stepTexts, steps.length)
    if (sections.some((section, index) => section !== other?.[index])) {
      return steps
    }
  }

  return steps.map((step, index) => {
    const section = sections[index]
    return section ? { ...step, section } : step
  })
}

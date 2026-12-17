import {
  afterColon,
  isAfterStepsLine,
  isBlank,
  isChatLine,
  isEndLine,
  isHeadingLine,
  isNoteLine,
  isNoteOpener,
  isNumbered,
  isSignOff,
  isTimeOrServingsLabel,
  labelOf,
  leadless,
  missingItemsOf,
  stillMissingOf,
  TIME_OR_SERVINGS,
} from './line-kinds'
import { labelsOf } from './read-head'
import {
  hasSeveralLines,
  isStepHeadingLine,
  sectionName,
  sentencesOf,
  splitNumbered,
  startsWithVerb,
  stepLineOf,
  stepsFromText,
} from '@/utils/recipe-lines'
import type { ListBlock, PastedLine, PasteWarning, StepsReading } from './types'
import type { StepRow } from '@/utils/types'

// Steps in a row that make what follows them a recipe's, not a sign-off
const MIN_NUMBERED = 2
const MIN_STEPS_FOR_NOTES = 2
// A step's heading is a few words: "Make the sauce"
const MAX_HEADING_WORDS = 5
// Sentences that make one step a method that should have been several
const LONG_STEP_SENTENCES = 3
// A heading and a step a renderer joined: "For serving: 5. Ladle into bowls"
const HEADING_AND_STEP = /^([^:\d]{1,60}):\s+(\d{1,3})[.)]\s+(\S.*)$/
// The same without the heading's colon, which only a step after the first
// can be joined to: "Make the filling 4. Toss the apples"
const BARE_HEADING_AND_STEP =
  /^(\p{Lu}[^:\d.!?]{0,59})\s(\d{1,3})[.)]\s+(\S.*)$/u
// What a time or servings label's value can say besides its numbers, so
// "Total time: 45 minutes" is a label and "Cook: 10 minutes a side" a step
const VALUE_WORDS = new RegExp(
  String.raw`\b(?:minutes?|mins?|hours?|hrs?|days?|h|m|about|around|approximately` +
    String.raw`|to|and|or|plus|overnight|servings?|people|portions|serves)\b` +
    String.raw`|[\d½¼¾⅓⅔/.,()–-]`,
  'gi',
)
const MAX_SERVINGS_WORDS = 1
// A step's number as a title's: "Step 1: Make the dough"
const STEP_TITLE = /^step\s*\d{1,3}\s*[.:)\-–]\s/i

type StepState = {
  numbered: number
  steps: number
  afterBlank: boolean
  marked: boolean
  /** The last line that reads as a step, which a note can't come before. */
  lastStep: number
  /** The last line with something on it. */
  last: number
}

const wordsOf = (text: string) => text.split(' ').filter(Boolean)

/**
 * Whether a line is a time or servings label, and nothing more. A time
 * needs its colon, since "Bake 25 minutes." is a step.
 */
function isPlainLabel(line: PastedLine) {
  const label = labelOf(line)
  if (!label || !TIME_OR_SERVINGS.has(label.key) || !/\d/.test(label.value)) {
    return false
  }
  if (label.key !== 'servings' && !leadless(line.match).includes(':')) {
    return false
  }
  const rest = wordsOf(label.value.replaceAll(VALUE_WORDS, ' '))
  return rest.length <= (label.key === 'servings' ? MAX_SERVINGS_WORDS : 0)
}

// A short line without a sentence's end, before a blank line or a step's
// number: "Assembly", "Make the glaze"
function isShortHeading(lines: PastedLine[], index: number) {
  const line = lines[index]
  if (isNumbered(line.text) || /[.!?]$/.test(line.text)) return false
  if (wordsOf(line.text).length > MAX_HEADING_WORDS || isSignOff(line)) {
    return false
  }
  const next = lines[index + 1]
  return next !== undefined && (isBlank(next) || isNumbered(next.text))
}

/** Whether a line is a heading among steps: "For the glaze:", "## Sauce". */
function isStepHeading(lines: PastedLine[], index: number) {
  const line = lines[index]
  if (line.long || line.rule || isBlank(line)) return false
  return (
    (isHeadingLine(line) && !/[.!?]$/.test(line.text)) ||
    isStepHeadingLine(leadless(line.text)) ||
    isShortHeading(lines, index)
  )
}

// A rule ends the steps unless more steps come after it
function ruleEnds(lines: PastedLine[], index: number) {
  let at = index + 1
  while (at < lines.length && isBlank(lines[at])) at++
  if (at === lines.length) return true
  return !isNumbered(lines[at].text) && !isStepHeading(lines, at)
}

// Whether a line ends the steps: the end of the recipe, its next title,
// what comes after the steps, or chat (R13)
function endsSteps(lines: PastedLine[], index: number, state: StepState) {
  const line = lines[index]
  if (line.long) return false
  if (line.rule) return ruleEnds(lines, index)
  if (
    isEndLine(line) ||
    labelOf(line)?.key === 'title' ||
    isAfterStepsLine(line) ||
    isNoteLine(line) ||
    stillMissingOf(line) !== undefined ||
    isPlainLabel(line)
  ) {
    return true
  }

  const unnumbered = !isNumbered(line.text)
  return (
    (state.numbered >= MIN_NUMBERED &&
      unnumbered &&
      line.indent === 0 &&
      state.afterBlank &&
      !isStepHeading(lines, index)) ||
    (state.steps >= 1 &&
      unnumbered &&
      (!state.marked || index === state.last) &&
      isSignOff(line)) ||
    (!state.marked &&
      state.steps >= MIN_STEPS_FOR_NOTES &&
      unnumbered &&
      index > state.lastStep &&
      isNoteOpener(line))
  )
}

// A line that's a step, even after one that starts as a note does: a
// numbered line, or one that starts with a verb, as "Baste with the butter."
const readsAsStep = (line: PastedLine) =>
  !line.long &&
  !isBlank(line) &&
  (isNumbered(line.text) || startsWithVerb(stepLineOf(line.text)))

/** Where a list of steps ends, and what comes after it starts. */
export function stepsEnd(lines: PastedLine[], marked: boolean) {
  const state: StepState = {
    numbered: 0,
    steps: 0,
    afterBlank: false,
    marked,
    lastStep: lines.findLastIndex(line => readsAsStep(line)),
    last: lines.findLastIndex(line => !isBlank(line)),
  }
  for (const [index, line] of lines.entries()) {
    if (isBlank(line)) {
      state.afterBlank = true
      continue
    }
    if (endsSteps(lines, index, state)) return index
    if (isNumbered(line.text)) state.numbered++
    if (!isStepHeading(lines, index)) state.steps++
    state.afterBlank = false
  }
  return lines.length
}

// A heading without its colon, joined to a step after the first
function bareJoined(text: string) {
  const joined = BARE_HEADING_AND_STEP.exec(text)
  return joined &&
    Number(joined[2]) > 1 &&
    wordsOf(joined[1]).length <= MAX_HEADING_WORDS
    ? joined
    : undefined
}

/**
 * A heading a renderer joined to its steps, and the steps, split at their
 * numbers when they count up: "To assemble: 4. Heat the oven. 5. Bake. 6.
 * Serve." A list that starts after 1 can't break into a paragraph, so the
 * heading above it takes it all in.
 */
function joinedSteps(text: string) {
  const joined = HEADING_AND_STEP.exec(text) ?? bareJoined(text)
  if (!joined) return
  const [, heading, number, rest] = joined
  const step = `${number}. ${rest}`
  const steps = splitNumbered(step, Number(number))
  return [`${heading.trim()}:`, ...(steps.length > 0 ? steps : [step])]
}

/**
 * A step's line as it's read: a heading a renderer joined to its steps
 * split from them, a numbered line all in bold or a Markdown heading as a
 * heading ("1. **Make the sauce**", "### Step 1: Make the dough"), and a
 * short line before a blank line, or named as an ingredient section is, as
 * a heading.
 */
function stepTextsOf(lines: PastedLine[], sections: Set<string>) {
  const last = lines.findLastIndex(line => !isBlank(line))
  return lines.flatMap((line, index) => {
    if (isBlank(line) || line.rule || line.long) return []
    const joined = joinedSteps(line.text)
    if (joined) return joined

    const bare = stepLineOf(line.text).replace(/:$/, '')
    const heading =
      !/[.!?]$/.test(bare) &&
      (isHeadingLine(line) ||
        isStepTitle(lines, index, bare) ||
        (index !== last && isShortLineHeading(lines, index, bare, sections)))
    return [heading ? `${bare}:` : line.text]
  })
}

// "Step 1: Make the dough", a title over the steps after it, which a
// selection copy left without its "###": a few words, before a line that
// isn't numbered
function isStepTitle(lines: PastedLine[], index: number, bare: string) {
  const next = lines[index + 1]
  return (
    STEP_TITLE.test(leadless(lines[index].text)) &&
    wordsOf(bare).length <= MAX_HEADING_WORDS &&
    next !== undefined &&
    !isBlank(next) &&
    !isNumbered(next.text)
  )
}

// A short line without a number, before a blank line or named as an
// ingredient section is: "Assembly", "Glaze"
function isShortLineHeading(
  lines: PastedLine[],
  index: number,
  bare: string,
  sections: Set<string>,
) {
  return (
    !isNumbered(lines[index].text) &&
    wordsOf(bare).length <= MAX_HEADING_WORDS &&
    (isBlank(lines[index + 1]) || sections.has(bare.toLowerCase()))
  )
}

type Trailing = {
  notes: string[]
  stillMissing: string[]
  dropped: boolean
}

// The list a line after the steps is in: notes under their heading, or
// what's still missing
type TrailingList = 'notes' | 'missing' | undefined

// Chat, a sign-off or a time or servings label, which are left out
const isLeftOut = (line: PastedLine) =>
  isChatLine(line) || isSignOff(line) || isTimeOrServingsLabel(line)

/**
 * A line after the steps that's neither "Still missing:" nor a heading: a
 * note, by its label, its opener or the heading it's under, an item of
 * what's still missing, or else text that's dropped. Chat, sign-offs and
 * labels are left out.
 */
function readTrailingText(
  trailing: Trailing,
  line: PastedLine,
  marked: boolean,
  list: TrailingList,
) {
  if (isLeftOut(line) && !isNoteLine(line)) return
  if (
    isNoteLine(line) ||
    (!marked && isNoteOpener(line)) ||
    (list === 'notes' && !line.long)
  ) {
    trailing.notes.push(leadless(line.text))
  } else if (list === 'missing') {
    trailing.stillMissing.push(...missingItemsOf(line))
  } else {
    trailing.dropped = true
  }
}

/**
 * What comes after the steps: notes under a heading such as "Tips", or
 * with a label or opener of their own, "Still missing:" and its list, and
 * time and servings labels. Sign-offs are left out, and anything else is
 * dropped, which the review says. After an end line, all of it is left
 * out (R13).
 */
function readTrailing(lines: PastedLine[], marked: boolean): Trailing {
  const trailing: Trailing = { notes: [], stillMissing: [], dropped: false }
  let list: TrailingList
  for (const line of lines) {
    if (isBlank(line) || line.rule) continue
    if (isEndLine(line)) break
    const missing = stillMissingOf(line)
    if (missing) {
      trailing.stillMissing.push(...missing)
      list = 'missing'
    } else if (isAfterStepsLine(line)) {
      const note = afterColon(line)
      if (note) trailing.notes.push(note)
      list = 'notes'
    } else {
      readTrailingText(trailing, line, marked, list)
    }
  }
  return trailing
}

// Whether the steps were split from one paragraph, or are one long step
function splitWarnings(texts: string[], steps: StepRow[]): PasteWarning[] {
  if (!hasSeveralLines(texts.join('\n')) && steps.length > 1) {
    return [{ code: 'split-paragraph' }]
  }
  if (
    steps.length === 1 &&
    sentencesOf(steps[0].text).length >= LONG_STEP_SENTENCES
  ) {
    return [{ code: 'one-long-step' }]
  }
  return []
}

/**
 * Reads a recipe's step lists into steps, each list in its own section
 * when it names one, up to where the steps end, and what comes after them
 * (R13). `sections` are the ingredients' sections, in lower case, which
 * tell a heading among the steps.
 */
export function readSteps(
  blocks: ListBlock[],
  marked: boolean,
  sections: Set<string>,
): StepsReading {
  const reading: StepsReading = {
    steps: [],
    notes: [],
    labels: {},
    stillMissing: [],
    dropped: false,
    long: false,
    warnings: [],
  }
  const allTexts: string[] = []
  for (const block of blocks) {
    const end = stepsEnd(block.lines, marked)
    const lines = block.lines.slice(0, end)
    const after = block.lines.slice(end)
    const texts = stepTextsOf(lines, sections)
    // A heading with no steps under it isn't one of them
    while (texts.at(-1)?.endsWith(':')) texts.pop()
    allTexts.push(...texts)
    reading.steps.push(
      ...stepsFromText(texts.join('\n'), block.section).map(step =>
        step.section ? { ...step, section: sectionName(step.section) } : step,
      ),
    )
    reading.long ||= lines.some(line => line.long)

    const trailing = readTrailing(after, marked)
    reading.notes.push(...trailing.notes)
    reading.stillMissing.push(...trailing.stillMissing)
    reading.dropped ||= trailing.dropped
    reading.labels = {
      ...labelsOf(after, TIME_OR_SERVINGS),
      ...reading.labels,
    }
  }
  reading.warnings = splitWarnings(allTexts, reading.steps)
  return reading
}

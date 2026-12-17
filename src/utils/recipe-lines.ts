import { isOnlyMethodHeading, methodLabelOf } from './cooking-methods'
import { parseIngredient } from './parse-ingredient'
import type { IngredientRow, ListLine, StepRow, StepSplit } from './types'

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

// A list's number in a method, as in "1. Heat", "2) Add" or "(3) Stir", with
// the bracket before it, if any, so that isn't left at the end of a step
const STEP_NUMBER = /(?<![\d(])\(?(\d{1,2})[).]\s*(?=[A-Z])/g

/**
 * Splits "1. Do this. 2) Do that." on its own numbering when the numbers
 * count up. The leading "1." may already have been removed, so the sequence
 * can also start at 2, or at `first`, when that's where it starts.
 */
export function splitNumbered(text: string, first?: number): string[] {
  const markers = [...text.matchAll(STEP_NUMBER)]
  const start = Number(markers[0]?.[1])
  const counts = markers.map(match => Number(match[1]))
  const startsRight =
    first === undefined ? start === 1 || start === 2 : start === first
  if (
    markers.length < 2 ||
    !startsRight ||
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

// Sentences glued together when paragraphs lost their spacing: "golden.Remove"
const GLUED = /[\d)a-z][!.?][A-Z][a-z]/

// Words a period never ends a sentence after: "Dr. Pepper", "St. Germain",
// "No. 2", "e.g. Parmesan", "approx. 2 cups"
const NEVER_ENDS = new Set([
  'dr',
  'mr',
  'mrs',
  'ms',
  'st',
  'mt',
  'no',
  'nos',
  'vs',
  'approx',
  'ca',
  'cf',
  'fig',
  'e.g',
  'i.e',
  'esp',
  'incl',
  'jr',
  'sr',
  'vol',
  'ft',
  'pp',
])

// A temperature's unit, which a sentence can end with: "350 F.",
// "400 degrees F.", "275˚F." or "400ºF."
const TEMPERATURE_UNIT = /\d\s*(?:[°˚º]\s*|degrees?\s+)?[CF]$/i

const TERMINATOR = /[!.?]/
// What can follow a sentence's period, as in `.)` and `."`, and come
// before the next sentence's first letter, as in `("`
const CLOSER = /[)\]"'”’]/
const OPENER = /[(["'“‘]/

// How deep in brackets text is after this character
function depthAfter(depth: number, char: string) {
  if (char === '(' || char === '[') return depth + 1
  if ((char === ')' || char === ']') && depth > 0) return depth - 1
  return depth
}

// Whether a period after this can end a sentence: not after "Dr." or
// "e.g.", nor after an initial ("J. Child"), though it can after a
// temperature's unit ("350 F."). Units end one only before a capital, as
// all sentences do, so "1 tsp. salt" doesn't.
function periodEnds(before: string) {
  const word = /[A-Za-z][.A-Za-z]*$/.exec(before)?.[0] ?? ''
  if (NEVER_ENDS.has(word.toLowerCase().replace(/\.$/, ''))) return false
  return !/^[A-Z]$/.test(word) || TEMPERATURE_UNIT.test(before)
}

/**
 * Splits text into its sentences. One ends at `.`, `!` or `?`, and any
 * closing quote or bracket after it, where a capital starts the next, after
 * a space or glued on ("golden.Remove"). It doesn't end inside brackets
 * ("(about 5 min. Check often)"), nor before a digit or a lowercase letter
 * ("1.5 cups", "a 400°F. oven"). An aside in brackets after a sentence
 * ("(Stir often.)") is a sentence of its own.
 */
export function sentencesOf(text: string): string[] {
  const s = text.replaceAll(/\s+/g, ' ').trim()
  const sentences: string[] = []
  let start = 0
  let depth = 0

  for (let i = 0; i < s.length; i += 1) {
    depth = depthAfter(depth, s[i])
    if (!TERMINATOR.test(s[i])) continue

    // Past the run of terminators and closers: "...", ".)", '."'
    let end = i + 1
    while (TERMINATOR.test(s[end] ?? '')) end += 1
    let closed = depth
    while (CLOSER.test(s[end] ?? '')) {
      closed = depthAfter(closed, s[end])
      end += 1
    }
    const glued =
      end === i + 1 &&
      /[\d)a-z]/.test(s[i - 1] ?? '') &&
      /^[A-Z][a-z]/.test(s.slice(end, end + 2))
    if (!glued && s[end] !== ' ') continue

    let next = s[end] === ' ' ? end + 1 : end
    while (OPENER.test(s[next] ?? '')) next += 1
    // A lowercase letter or a digit next, or nothing, doesn't start one
    if (!/[A-Z]/.test(s[next] ?? '')) continue
    if (closed > 0) continue
    if (s[i] === '.' && !periodEnds(s.slice(0, i))) continue

    sentences.push(s.slice(start, end).trim())
    // An opener, as in "(Stir…", starts the next sentence
    start = s[end] === ' ' ? end + 1 : end
    depth = closed
    i = end - 1
  }

  const rest = s.slice(start).trim()
  return rest ? [...sentences, rest] : sentences
}

// The verbs a step most often starts with
const VERBS = new Set(
  `add adjust arrange assemble bake baste beat blanch blend boil braise bring
  broil brown brush butter carve char chill chop coat combine cook cool core
  cover crack crimp crumble crush cut deglaze dice dip discard dissolve divide
  dot drain dredge drizzle drop dust fill finish flip fluff fold form freeze
  fry garnish glaze grate grease grill grind halve heat increase invert keep
  knead ladle layer leave let line lower make marinate mash measure melt
  microwave mix moisten nestle oil open pack pan-fry pat peel pierce pinch
  pipe pit place poach pound pour preheat prepare press prick process pulse
  puree purée put quarter reduce refrigerate reheat remove repeat reserve rest
  return rinse roast roll rub saute sauté scald scatter scoop scrape scrub
  sear season seed separate serve set shake shape shave shell shred shuck
  sift simmer skewer skim slice slide smash soak spoon spray spread sprinkle
  squeeze steam stir stir-fry strain stuff swirl taste tear thread tie toast
  top toss transfer trim tuck turn uncover unmold warm wash whip whisk wipe
  working using wrap zest`.split(/\s+/),
)

// A sentence that starts a new part of the method: a new pan or bowl, a
// task alongside, a new heat
const STARTS_PHASE = new RegExp(
  String.raw`^(?:meanwhile|in (?:a|an|the same|another|the bowl|a separate)\b|using (?:a|an|the) (?:clean|separate)|while\b|when\b|once\b|after\b|before\b|to (?:serve|assemble|finish|make)|for (?:the|a)\b|preheat|prepare|return|heat\b|bring\b|wipe out)`,
  'i',
)

// A sentence that finishes the part before it: "Remove … and set aside"
const CLOSES_PHASE = new RegExp(
  String.raw`^(?:remove|transfer|set aside|drain|reserve|discard|keep warm|let (?:\w+ )?(?:cool|stand|rest|sit)|cool|season (?:with|to taste)|cover|turn off)`,
  'i',
)

// What a part of the method ends with: a time ("about 6 minutes", "2 to 3
// minutes", "1 1/2 hours"), or a cue for when it's done, or putting
// something aside or to chill, though not chilli
const TIME = new RegExp(
  String.raw`\b\d+(?:\s*(?:\/\s*\d+|½|¼|¾))?(?:\s*(?:to|-|–|or)\s*\d+(?:\s*\/\s*\d+)?)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b`,
  'i',
)
const ENDS_PHASE = new RegExp(
  String.raw`\b(?:until\b|set (?:[\w-]+ ){0,3}aside|keep warm|reserve|transfer|remove|drain|cool(?:ed|s)?\b|chill(?:ed|s)?\b|refrigerate|(?:each|per) side|let (?:\w+ )?(?:stand|rest|sit|cool))`,
  'i',
)

const firstWord = (sentence: string) =>
  (/^[“"'(]*([A-Za-zÀ-ÿ-]+)/.exec(sentence)?.[1] ?? '').toLowerCase()

/** Whether text starts with a verb a step often starts with: "Baste", "Serve". */
export const startsWithVerb = (text: string) => VERBS.has(firstWord(text))

// A sentence shorter than this goes with the step before it, as "Drain."
// does, and so does a last step this short, as "Serve." is
const SHORT_SENTENCE = 40
// A step shorter than this takes the next sentence too
const SHORT_STEP = 60
// A step longer than this is more likely to end at the next sentence
const LONG_STEP = 320
// The score from which a sentence starts a new step
const STARTS_STEP = 3

/**
 * How likely it is that `next` starts a step after the sentences of the
 * step so far. A step likely ends with a time, a cue for when it's done or
 * something set aside, and the next starts a new part of the method or
 * with a verb. A short sentence, one that finishes what the step does, or
 * an aside in brackets goes with the step, and a step that's short takes
 * more, while one that's long or has several sentences is likely done.
 */
function startsStep(step: string[], next: string) {
  // An aside is about the sentence before it, however long the step is
  if (/^[([]/.test(next)) return false

  const length = step.join(' ').length
  let score = 0
  if (TIME.test(step.at(-1) ?? '') || ENDS_PHASE.test(step.at(-1) ?? '')) {
    score += 2
  }
  if (STARTS_PHASE.test(next)) score += 2
  else if (startsWithVerb(next)) score += 1
  if (CLOSES_PHASE.test(next)) score -= 2
  if (next.length < SHORT_SENTENCE) score -= 3
  if (length < SHORT_STEP) score -= 2
  if (step.length >= 3) score += 1
  if (step.length >= 4) score += 2
  if (length > LONG_STEP) score += 2
  return score >= STARTS_STEP
}

/** Groups sentences into steps of a few each, where each part ends. */
function groupSentences(sentences: string[]): string[] {
  const groups: string[][] = []
  for (const sentence of sentences) {
    const step = groups.at(-1)
    if (step && !startsStep(step, sentence)) step.push(sentence)
    else groups.push([sentence])
  }

  const steps = groups.map(step => step.join(' '))
  const last = steps.at(-1) ?? ''
  if (steps.length > 1 && last.length < SHORT_SENTENCE) {
    return [...steps.slice(0, -2), `${steps.at(-2)} ${last}`]
  }
  return steps
}

// A method this long, with this many sentences, is likely several steps
const LONG_METHOD = 250
const METHOD_SENTENCES = 3
// Sentences glued together are split from this long, as they always were,
// even when there are fewer of them
const GLUED_METHOD = 300

/**
 * Splits a step that reads as several, as a method some sites give as one
 * paragraph does: on its own numbering ("1. … 2) …"), or else into groups
 * of its sentences, where each part of the method seems to end, when it's
 * long or its sentences were glued together. Short steps stay whole.
 */
export function splitStep(text: string): StepSplit {
  const numbered = splitNumbered(text)
  if (numbered.length > 1) return { parts: numbered, guessed: false }

  const sentences = sentencesOf(text)
  const long =
    text.length >= LONG_METHOD && sentences.length >= METHOD_SENTENCES
  const glued = text.length >= GLUED_METHOD && GLUED.test(text)
  const grouped = long || glued ? groupSentences(sentences) : []
  return grouped.length > 1
    ? { parts: grouped, guessed: true }
    : { parts: [text], guessed: false }
}

type StepLike = { text: string; section?: string | null }

/**
 * Some sites put a whole method into one step. When that happens, split it
 * back up into steps in its section, saying whether where they end is a
 * guess. A method of several steps is left as its author split it: long
 * paragraphs there are the author's own steps.
 */
export function splitMethod<S extends StepLike>(
  steps: S[],
): { steps: S[]; guessed: boolean } {
  if (steps.length !== 1) return { steps, guessed: false }

  const [step] = steps
  const { parts, guessed } = splitStep(step.text)
  return {
    steps: parts.length > 1 ? parts.map(text => ({ ...step, text })) : steps,
    guessed,
  }
}

/**
 * Splits a method that came as one step on its own numbering only, as its
 * page's markup is read. The rest is a guess, which the import makes and
 * warns about.
 */
export function splitNumberedMethod(steps: ListLine[]): ListLine[] {
  const [step] = steps
  const numbered = steps.length === 1 ? splitNumbered(step.text) : []
  return numbered.length > 1 ? numbered.map(text => ({ ...step, text })) : steps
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

// What comes after a recipe's steps, not a group of them: "Notes",
// "Make ahead", "Storage instructions", "Nutrition facts", "Tools", "You
// might also like"
const AFTER_STEPS = new RegExp(
  String.raw`^(?:(?:recipe|cook'?s|chef'?s)\s+)?(?:${[
    'notes?',
    'tips?',
    String.raw`storage\b.*`,
    String.raw`(?:reheating|freezing)\b.*`,
    String.raw`make[- ]ahead\b.*`,
    'variations?',
    String.raw`substitutions?\b.*`,
    'serving suggestions?',
    String.raw`equipment\b.*`,
    'tools?',
    'faqs?',
    'frequently asked questions',
    String.raw`nutrition(?:al)?\b.*`,
    String.raw`you (?:might|may) also like\b.*`,
    String.raw`related\b.*`,
    String.raw`more recipes\b.*`,
  ].join('|')})$`,
  'i',
)

/**
 * Whether a heading starts what comes after a recipe's steps rather than a
 * group of them, such as "Notes", "Storage:", "Make-ahead tips", "Equipment"
 * or "Nutrition facts".
 */
export const isAfterStepsHeading = (heading: string) =>
  AFTER_STEPS.test(heading.trim().replace(/\s*:$/, ''))

/**
 * A heading as a section's name, without its colon, and in sentence case
 * when it's all in capitals: "FOR THE COOKIES" reads as "For the cookies".
 */
export function sectionName(heading: string) {
  const name = heading.trim().replace(/\s*:$/, '')
  return /\p{Ll}/u.test(name)
    ? name
    : name.charAt(0) + name.slice(1).toLowerCase()
}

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
 * Whether a line among steps is a heading for the steps after it: one as
 * ingredients have ("For the glaze:", "SAUCE", "## Sauce"), or only a way
 * to cook the recipe ("Instant Pot", "Stovetop method"). Not a sentence, as
 * "Stir well." is, nor one that says more than a way, as "Remove from the
 * oven" typed without its full stop does, nor one "For" or "To" starts ("To
 * serve, top with herbs"), nor a step with a way's label ("Slow cooker:
 * cook on low").
 */
function isStepHeading(line: string, marked: boolean, capitals: boolean) {
  if (/[.!?…]$/.test(line)) return false
  if (marked) return true
  if (isOnlyMethodHeading(line)) return !methodLabelOf(line)
  return (
    isIngredientHeading(line, capitals) &&
    (line.endsWith(':') || !line.includes(','))
  )
}

/**
 * Whether a line on its own among a page's steps is a heading for the
 * steps after it, read as Add several reads one: "For the glaze:", "TO
 * SERVE" or "Stovetop method", and not "Stir well."
 */
export const isStepHeadingLine = (line: string) =>
  isStepHeading(line, false, true)

/**
 * Reads steps typed or pasted one a line, without their own numbers or
 * bullets, or the list's own title. Headings such as "For the glaze:" or
 * "Instant Pot" make the section of the lines after them, and lines before
 * any heading go in `section`, the group they're added to. A method pasted
 * as a single paragraph is split into steps, on its numbers if it's
 * numbered as it goes ("1. Heat the oven. 2. Mix…"), or else into groups of
 * its sentences if it's long.
 */
export function stepsFromText(
  text: string,
  section?: string | null,
): StepRow[] {
  const lines = linesOf(text)
    .map(line => ({ text: unmarked(line), marked: isMarkdownHeading(line) }))
    .filter(line => line.text && !LIST_TITLE.test(line.text))
  // Steps typed all in capitals have no headings in capitals
  const capitals = lines.some(line => /\p{Ll}/u.test(line.text))
  const grouped = sectionsOf(
    lines.map(line => {
      const bare = unbulleted(line.text, STEP_MARK)
      const heading = isStepHeading(bare, line.marked, capitals)
      return { text: heading ? bare : line.text, heading }
    }),
    true,
  )
  // Split before the numbers go, as they're what it's split on
  const parts =
    grouped.length === 1
      ? splitStep(grouped[0].text).parts.map(part => ({
          ...grouped[0],
          text: part,
        }))
      : grouped

  return parts
    .map(part => ({
      text: unbulleted(part.text, STEP_MARK),
      section: part.section ?? section,
    }))
    .filter(step => step.text)
}

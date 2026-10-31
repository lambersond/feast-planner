/** A step as the recipe gives it, in the section it's in, if any. */
type StepLike = { text: string; section?: string | null }

/** One way to cook a recipe, such as "Instant Pot" or "Stovetop". */
export type CookingMethod<S> = {
  /** What to call it, as "Instant Pot", "Charcoal grill" or "Slow cooker". */
  name: string
  /**
   * The section of its steps, as the recipe names it, such as "Instant Pot
   * Instructions". Its steps in other sections are parts of it, like a
   * sauce made only that way.
   */
  section: string
  steps: S[]
}

/**
 * A recipe's steps when it gives more than one way to cook it: the steps
 * every way shares before them, each way's own steps, and the steps every
 * way shares after them. Every step is in exactly one of them, in order.
 */
export type RecipeMethods<S> = {
  before: S[]
  methods: CookingMethod<S>[]
  after: S[]
}

/** A word for a way to cook, and the method it names. */
type MethodWord = {
  pattern: string
  method: string
  /** It says how a food was cooked, as "grilled" does, not what with. */
  describes?: boolean
  /** It's something to do as well as what with, as "grill" is. */
  verb?: boolean
}

// The methods that cook under pressure, which a title naming one of them
// means: an Instant Pot recipe is a pressure cooker recipe
const PRESSURE = new Set([
  'Instant Pot',
  'Pressure cooker',
  'Multicooker',
  'Ninja Foodi',
])

// The words for each way to cook, read with hyphens as spaces, the longer
// first where one starts another: "stove top" before "stove"
const METHOD_WORDS: MethodWord[] = [
  { pattern: 'instant ?pot', method: 'Instant Pot' },
  { pattern: 'pressure cook(?:er|ing)', method: 'Pressure cooker' },
  { pattern: 'multi ?cooker', method: 'Multicooker' },
  { pattern: 'ninja foodi', method: 'Ninja Foodi' },
  { pattern: 'slow cooker', method: 'Slow cooker' },
  { pattern: 'crock ?pot', method: 'Slow cooker' },
  { pattern: 'stove ?top', method: 'Stovetop' },
  { pattern: 'stove', method: 'Stovetop' },
  { pattern: 'dutch oven', method: 'Dutch oven' },
  { pattern: 'oven', method: 'Oven' },
  { pattern: 'baked', method: 'Oven', describes: true },
  { pattern: 'baking', method: 'Oven' },
  { pattern: 'bake', method: 'Oven', verb: true },
  { pattern: 'air ?fryer', method: 'Air fryer' },
  { pattern: 'air ?fried', method: 'Air fryer', describes: true },
  { pattern: 'air ?fry', method: 'Air fryer', verb: true },
  { pattern: '(?:charcoal|gas) grill', method: 'Grill' },
  { pattern: 'grilled', method: 'Grill', describes: true },
  { pattern: 'grilling', method: 'Grill' },
  { pattern: 'grill', method: 'Grill', verb: true },
  { pattern: 'smoker', method: 'Smoker' },
  { pattern: 'sous vide', method: 'Sous vide' },
  { pattern: 'microwave', method: 'Microwave', verb: true },
]

const METHOD_WORD = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:${METHOD_WORDS.map(word => `(${word.pattern})`).join('|')})(?![\p{L}\p{N}])`,
  'gu',
)

// Before a heading's method: bullets and dashes, and numbering like "1)",
// "3a.", "Step 2:" or "Option 1 -"
const LEADING_MARK = new RegExp(
  String.raw`^(?:[\p{Pd}•·*▪●◦■►>]+|\(?\d{1,2}[a-z]?[.):]|\d{1,2}[a-z]?\s+\p{Pd}|(?:step|method|option|version|way)\s*#?\d{1,2}[a-z]?\s*[.:)\p{Pd}]?)\s*`,
  'iu',
)

// After it: a colon, an asterisk pointing to a footnote, or a dash
const TRAILING_MARK = /[\s:*\p{Pd}]+$/u

// "the", "a" or "your" before a method
const ARTICLE = String.raw`(?:\s+(?:the|an?|your))?`

// A method to do, as "air fry" and "bake" are
const METHOD_VERB = String.raw`(?:air[\s-]?fry|bake|grill|microwave|sous[\s-]vide)\b`

// "To" before one, which makes what follows a heading for doing it that
// way rather than a step, as "To grill the chicken" is
const TO_METHOD_VERB = new RegExp(String.raw`^\W*to\s+${METHOD_VERB}`, 'iu')

// Words before a method that only lead up to it: "For the", "To make it in
// the", "To cook on the", "How to make", "To" before "air fry" or "bake",
// "Alternative:", "Alternate method:", "Or"
const LEADING_WORDS = new RegExp(
  String.raw`^(?:${[
    `for${ARTICLE}`,
    String.raw`(?:how\s+)?to\s+(?:make|cook)(?:\s+(?:it|this|them))?(?:\s+(?:in|on|with|using)${ARTICLE})?`,
    String.raw`make\s+(?:it|this|them)\s+(?:in|on|with|using)${ARTICLE}`,
    String.raw`to(?=\s+${METHOD_VERB})`,
    String.raw`alternat(?:e|ive|ively)(?:\s+(?:method|option|version|way))?`,
    'or',
  ].join('|')})(?:\s*[:,\p{Pd}]\s*|\s+)`,
  'iu',
)

// Words after one that only say it's a way of making it: "Instructions",
// "Method", "Version", "Option"
const TRAILING_WORDS =
  /\s+(?:instructions|directions|methods?|version|function|option|alternative)$/iu

// An aside in brackets at the end of a heading
const ASIDE = /\s*\(([^()]*)\)$/u

// The parts of a dish or stages of making it that a section can name,
// rather than a way to cook it: "Slow cooker sauce", "Glaze", "Serving",
// "Instant Pot prep work", "Make ahead"
const NEVER_A_METHOD = new RegExp(
  String.raw`(?<![\p{L}])(?:${[
    'sauces?',
    'glazes?',
    'crusts?',
    'marinades?',
    'toppings?',
    'fillings?',
    'doughs?',
    'batters?',
    'dressings?',
    'serving',
    'garnish(?:es)?',
    'prep',
    'preparation',
    'assembly',
    'finishing',
    'make ahead',
    'notes?',
    'tips?',
    'variations?',
    'substitutions?',
    'storage',
    'storing',
    'leftovers',
    'reheat(?:ing)?',
    'freez(?:e|ing)',
    'abbreviated recipe',
    'full recipe',
  ].join('|')})(?![\p{L}])`,
  'iu',
)

// Words around a method that don't name a dish: "In the Instant Pot",
// "Stovetop or Dutch oven", "Instant Pot (slow cooker function)"
const FILLER = new Set(
  `in on the a an your using with by via or and & + / cooking cooked style
  mode setting function method methods instructions directions version way`.split(
    /\s+/,
  ),
)

// Words that make a heading a sentence of the method when they come right
// after its method: "Grill the chicken", "Microwave until melted"
const FUNCTION_WORDS = new Set(
  `the a an your it them this that these those until for at over on in into
  onto to about then from`.split(/\s+/),
)

// Verbs a heading for a stage of the method starts with: "Cook in the slow
// cooker", "Finish on the grill", "Brown on the stovetop"
const STAGE_VERBS = new Set(
  `add assemble boil braise bring brown char combine cook cool finish fry
  heat keep marinate melt mix place pour prepare preheat put rest return
  roast saute sauté sear season serve set simmer start steam stir toast
  transfer turn warm whisk`.split(/\s+/),
)

// A heading has a few words, or it's a sentence about the method
const MAX_HEADING_WORDS = 7
const MAX_HEADING_LENGTH = 80

/** What a heading says about a way to cook. */
type MethodHeading = {
  /** The heading without the words around its method, as written. */
  cleaned: string
  /** What headings for the same method share: `cleaned`, ignoring case. */
  key: string
  /** The methods it names, in order: "Instant Pot", "Slow cooker". */
  methods: string[]
  /** The other words in it, the dish it makes: "bone broth", or "". */
  dish: string
  /**
   * Whether it names a food by how it's cooked, or what to do to it, as
   * "Grilled chicken" and "Grill the chicken" do.
   */
  describesDish: boolean
}

// A method's word found in some text, where it is, and as it's written
// there, without spaces, so "Crock Pot" and "crockpot" are the same
type FoundWord = {
  word: MethodWord
  index: number
  length: number
  text: string
}

// For reading words, hyphens are spaces: "Crock-Pot", "Oven-baked"
const readable = (text: string) =>
  text
    .toLowerCase()
    .replaceAll(/[\p{Pd}_]/gu, ' ')
    .replaceAll(/\s+/g, ' ')

function methodWordsIn(text: string): FoundWord[] {
  return [...readable(text).matchAll(METHOD_WORD)].map(match => ({
    word: METHOD_WORDS[match.slice(1).findIndex(Boolean)],
    index: match.index,
    length: match[0].length,
    text: match[0].replaceAll(' ', ''),
  }))
}

const wordsOf = (text: string) =>
  text.split(/[\s()[\],/&+]+/).filter(word => /\p{L}/u.test(word))

// An aside that says which of a cooker's functions to use: "(slow cook
// function)", "(pressure setting)"
const FUNCTION_ASIDE = /\b(?:function|setting|mode)\s*$/iu

// A heading's aside on time or heat goes ("Oven (375°F)"), and so does one
// about something else ("Stovetop (with lean beef)"), though not one that
// says how ("Instant Pot (slow cooker function)", "Instant Pot (pressure
// cook function)")
const withoutAside = (aside: string, inside: string) =>
  /\d/.test(inside) ||
  (methodWordsIn(inside).length === 0 && !FUNCTION_ASIDE.test(inside))
    ? ''
    : aside

/**
 * A heading without what's around its method: "For the Instant Pot:"
 * becomes "Instant Pot", "Stove Top Instructions" "Stove Top", "3a. Slow
 * cooker version" "Slow cooker" and "Oven Instructions *" "Oven".
 */
function cleanHeading(heading: string) {
  let cleaned = heading.replaceAll(/\s+/g, ' ').trim()
  let before
  do {
    before = cleaned
    cleaned = cleaned
      .replace(LEADING_MARK, '')
      .replace(TRAILING_MARK, '')
      .replace(LEADING_WORDS, '')
      .replace(ASIDE, withoutAside)
      .replace(TRAILING_WORDS, '')
      .trim()
  } while (cleaned !== before)
  return cleaned
}

// Whether a word starts, or is, a stage of the method: "cook", "brown"
const isStageVerb = (word: string | undefined) =>
  word !== undefined && STAGE_VERBS.has(word)

/**
 * Reads a heading as a way to cook, or not. It names one when, without
 * the words around it, it's only a method ("Instant Pot", "Oven baking",
 * "In the slow cooker"), or a method and a dish in a few words ("Instant
 * Pot bone broth", "Chili in the slow cooker"). It doesn't when it names a
 * part of the dish or a stage ("For the sauce", "Prep work"), when it's a
 * sentence ("Grill the chicken", "Bake for 20 minutes."), or when its
 * method is only a pot ("Dutch oven pot roast"), unless that's all it is.
 */
function readHeading(heading: string): MethodHeading | undefined {
  const cleaned = cleanHeading(heading)
  if (
    cleaned.length > MAX_HEADING_LENGTH ||
    /\d/.test(cleaned) ||
    /[!.?;](?:\s|$)/.test(cleaned) ||
    NEVER_A_METHOD.test(readable(cleaned))
  ) {
    return undefined
  }

  const text = readable(cleaned)
  // A Dutch oven is a pot more often than a way to cook: it's one only
  // when that's the whole heading
  const found = methodWordsIn(cleaned).filter(
    ({ word }) => word.method !== 'Dutch oven' || text === 'dutch oven',
  )
  const [first] = found
  if (!first) return undefined

  const words = wordsOf(text)
  const leading = wordsOf(text.slice(0, first.index))
  const after = wordsOf(text.slice(first.index + first.length))
  // What it says in brackets about how names no dish: "Instant Pot
  // (pressure cook function)"
  const rest = wordsOf(
    text.replace(ASIDE, '').replaceAll(METHOD_WORD, ' '),
  ).filter(word => !FILLER.has(word))

  // "Cook in the slow cooker", "Pressure cook in the Instant Pot"
  if (leading.some(word => isStageVerb(word))) return undefined
  const leads = leading.every(word => FILLER.has(word))
  const [next] = after
  // A method to do that the heading doesn't say to do is a step: "Bake in
  // the oven", "Grill the chicken", "Microwave until melted"
  const toDo = TO_METHOD_VERB.test(heading)
  const verb = leads && first.word.verb === true
  if (verb && !toDo && FUNCTION_WORDS.has(next)) return undefined
  if (rest.length > 0) {
    if (words.length > MAX_HEADING_WORDS) return undefined
    // "Oven roast the vegetables", "Slow cooker on low"
    if (leads && !toDo && (FUNCTION_WORDS.has(next) || isStageVerb(next))) {
      return undefined
    }
  }

  return {
    cleaned,
    key: text,
    methods: found.map(({ word }) => word.method),
    dish: rest.join(' '),
    describesDish:
      rest.length > 0 &&
      (verb || first.word.describes === true || (next ?? '').endsWith('ed')),
  }
}

/**
 * Whether a heading, a step's section or a label before one, names a way
 * to cook the recipe: "Instant Pot Instructions", "For the slow cooker:",
 * "STOVE TOP", "Air fry", "Oven Baked Method" or "Instant Pot Bone Broth".
 * Not "For the sauce", "Prep work", "Grill the chicken" or "Bake for 20
 * minutes".
 */
export function isMethodHeading(heading: string) {
  return readHeading(heading) !== undefined
}

/**
 * Whether a heading names only a way to cook, as "Stovetop Method" and "In
 * the slow cooker" do, and not a dish as well, as "Grilled chicken" and
 * "Instant Pot bone broth" do.
 */
export function isOnlyMethodHeading(heading: string) {
  const read = readHeading(heading)
  return read !== undefined && !read.dish
}

/**
 * What makes headings name the same method, as "Instant Pot:" and "For
 * the instant pot" do, or `undefined` for a heading that doesn't name one.
 */
export function methodKeyOf(heading: string) {
  return readHeading(heading)?.key
}

/**
 * The ways to cook a heading names, whatever words it uses for them, as
 * "Oven:" and "Bake" both name "Oven", or `undefined` for a heading that
 * doesn't name one.
 */
export function methodsNamedBy(heading: string) {
  const methods = readHeading(heading)?.methods
  return methods && [...new Set(methods)].toSorted().join(' and ')
}

// A label before a step's text: "Slow Cooker: Cook on low…"
const LABEL = /^\s*([^:]{2,60}?)\s*:\s+(?=\S)/u

/**
 * Splits a method's label from the start of a step, as in "Instant Pot
 * directions: Add everything…" or "Slow Cooker: Cook on low…", giving the
 * label as written and the step without it. A step that doesn't start with
 * a method's label gives `undefined`.
 */
export function methodLabelOf(
  text: string,
): { label: string; text: string } | undefined {
  const match = LABEL.exec(text)
  if (!match || !isMethodHeading(match[1])) return undefined
  return { label: match[1], text: text.slice(match[0].length).trim() }
}

// Names that keep their capitals in a heading made sentence case
const PROPER_NAMES: [RegExp, string][] = [
  [/\binstant pot\b/giu, 'Instant Pot'],
  [/\bninja foodi\b/giu, 'Ninja Foodi'],
  [/\bcrock([ -]?)pot\b/giu, 'Crock$1Pot'],
  [/\bdutch oven\b/giu, 'Dutch oven'],
]

/**
 * A heading in sentence case: "INSTANT POT (SLOW COOKER FUNCTION)" reads
 * "Instant Pot (slow cooker function)", and "Instant Pot Bone Broth"
 * "Instant Pot bone broth". Abbreviations in a heading that isn't all in
 * capitals stay, as "BBQ" does.
 */
function sentenceCase(heading: string) {
  const shouting = !/\p{Ll}/u.test(heading)
  let text = heading.replaceAll(/\p{L}+/gu, word =>
    !shouting && word.length > 1 && word === word.toUpperCase()
      ? word
      : word.toLowerCase(),
  )
  for (const [name, proper] of PROPER_NAMES) {
    text = text.replaceAll(name, proper)
  }
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// The name a heading's method goes by on its own: "Instant Pot" for "For
// the instant pot:", or `undefined` for one that says more, as "Instant
// Pot (slow cooker function)" does, or names a dish only it makes
function canonicalName(heading: MethodHeading, sharedDish: boolean) {
  const [method, ...others] = heading.methods
  const one = others.every(other => other === method)
  return one && (!heading.dish || sharedDish) ? method : undefined
}

/**
 * Names each method: by the method alone where its heading is only that
 * ("Instant Pot", "Stovetop"), or says only the dish every method makes
 * ("Instant Pot Bone Broth" beside "Slow Cooker Bone Broth"), or by its
 * heading otherwise, or where two would share a name ("Charcoal grill" and
 * "Gas grill"). A name still shared gets a number, so each can be told
 * apart and remembered.
 */
function namesOf(headings: MethodHeading[]) {
  const [{ dish }] = headings
  const sharedDish = headings.every(heading => heading.dish === dish)
  const canonical = headings.map(heading => canonicalName(heading, sharedDish))
  const names = headings.map((heading, i) => {
    const name = canonical[i]
    const shared = canonical.filter(other => other === name).length > 1
    return name && !shared ? name : sentenceCase(heading.cleaned)
  })

  return names.map((name, i) => {
    const earlier = names.slice(0, i).filter(other => other === name).length
    return earlier > 0 ? `${name} ${earlier + 1}` : name
  })
}

/**
 * The headings of a recipe's sections that name its ways to cook it.
 * Headings that say what they make as well, as "Instant Pot bone broth"
 * does, name ways to make one dish: they count when they all make the
 * same one, and not when they make different ones, as "Grilled chicken"
 * and "Oven roasted potatoes" are parts of a dish. One that names a food
 * by how it's cooked, or what to do to it, counts only alongside another
 * way to make that food, as "Grilled chicken" does with "Baked chicken",
 * and "To grill the chicken" with "To bake the chicken". One alone after a
 * heading that's only a method is a part every way shares, as "Stovetop
 * gravy" is after "Slow cooker" and "Instant Pot".
 */
function methodHeadingsOf(sections: string[]) {
  const headings = new Map<string, MethodHeading>()
  for (const section of sections) {
    const heading = readHeading(section)
    if (heading) headings.set(section, heading)
  }

  const dishes = [...headings.values()]
    .filter(heading => heading.dish)
    .map(heading => heading.dish)
  const oneDish = new Set(dishes).size === 1
  let afterMethod = false
  for (const [section, { dish, describesDish }] of headings) {
    const shared = dishes.filter(other => other === dish).length > 1
    if (dish && !shared && (describesDish || !oneDish || afterMethod)) {
      headings.delete(section)
    }
    afterMethod ||= !dish
  }
  return headings
}

/**
 * Works out the ways to cook a recipe that gives more than one, such as
 * Instant Pot and stovetop, from the sections of its steps. Each way is
 * the steps in a section that names it, with any sections after them
 * before the next way, as a sauce made only that way is. Steps before the
 * first way, unsectioned or in sections like "Prep work", are shared, and
 * so are those after the last. A recipe with fewer than two ways gives
 * `undefined`, so a lone "Bake" section is only a stage of the method.
 */
export function methodsOf<S extends StepLike>(
  steps: S[],
): RecipeMethods<S> | undefined {
  const sections = [
    ...new Set(steps.map(step => step.section).filter(Boolean)),
  ] as string[]
  const headings = methodHeadingsOf(sections)
  const keys = new Set([...headings.values()].map(heading => heading.key))
  if (keys.size < 2) return undefined

  const headingOf = (step: S) =>
    step.section ? headings.get(step.section) : undefined
  const first = steps.findIndex(step => headingOf(step))
  const last = steps.findLastIndex(step => headingOf(step))

  const found: { heading: MethodHeading; section: string; steps: S[] }[] = []
  for (const step of steps.slice(first, last + 1)) {
    const heading = headingOf(step)
    const current = found.at(-1)
    if (heading && heading.key !== current?.heading.key) {
      found.push({ heading, section: step.section as string, steps: [step] })
    } else {
      current?.steps.push(step)
    }
  }

  const names = namesOf(found.map(({ heading }) => heading))
  return {
    before: steps.slice(0, first),
    methods: found.map(({ section, steps }, i) => ({
      name: names[i],
      section,
      steps,
    })),
    after: steps.slice(last + 1),
  }
}

/**
 * The method a recipe's title names, as "Instant Pot Chili" does its
 * Instant Pot way, or `undefined` when it names none of them. Where it
 * names several, the one it names first. A method named the same way is
 * chosen before one that's the same kind ("Gas grill" before "Charcoal
 * grill" for "Gas Grill Burgers"), and that before one that cooks the
 * same way (a pressure cooker for an Instant Pot recipe).
 */
export function methodInTitle<M extends { name: string; section?: string }>(
  title: string,
  methods: readonly M[],
): M | undefined {
  const wordsOfMethod = methods.map(method =>
    methodWordsIn(`${method.name} ${method.section ?? ''}`),
  )

  for (const named of methodWordsIn(title)) {
    const matches = [
      (found: FoundWord) => found.text === named.text,
      (found: FoundWord) => found.word.method === named.word.method,
      (found: FoundWord) =>
        PRESSURE.has(found.word.method) && PRESSURE.has(named.word.method),
    ]
    for (const match of matches) {
      const index = wordsOfMethod.findIndex(words =>
        words.some(found => match(found)),
      )
      if (index !== -1) return methods[index]
    }
  }
  return undefined
}

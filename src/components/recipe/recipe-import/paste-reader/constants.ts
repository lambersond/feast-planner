import type { PasteWarningCode } from './types'

// The lines that mark out the recipe prompt and the recipe format. The prompt
// is made from them and the reader finds them, so both always agree. A later
// format is "v2": what v1 means never changes, as people reuse old chats.

/** The prompt's first line. It isn't a start line. */
export const PROMPT_FIRST = 'Recipe helper for Feast Planner'
/** The prompt's last line. */
export const PROMPT_LAST = 'End of Feast Planner instructions'
/** The line before the prompt's example of the format. */
export const EXAMPLE_INTRO =
  "Here is an example of the format. It isn't my recipe:"
/** The line a recipe in the format starts with. */
export const FORMAT_START = 'Feast Planner recipe v1'
/** The line a recipe in the format ends with. */
export const FORMAT_END = 'End of recipe'
/** What the assistant says before the recipe, which is a chat line. */
export const COPY_LINE = 'Copy this whole message into Feast Planner.'

/**
 * The label a recipe the person's assistant wrote with our prompt gets, which
 * can be removed.
 */
export const AI_DRAFTED_LABEL = 'ai drafted'

/** The longest line read as a heading or a list's title. */
export const MAX_HEADING = 80
/** The longest line read as a label, as "Servings: 4" is. */
export const MAX_LABEL = 200
/** The longest chat line read as a list's title, as "Here's what you'll need:" is. */
export const MAX_CHAT_TITLE = 120
/** A line shorter than this, ending a sentence, can start the steps. */
export const MIN_STEP = 25

/** A recipe's start line, in any version of the format: "Feast Planner recipe v1". */
export const START_LINE = /^feast\s*planner\s+recipe\s+v\d+\b/i
/** A recipe's end line: "End of recipe", "End of the recipe". */
export const END_LINE = /^end\s+of\s+(?:the\s+)?recipe\b/i

/** What each kind of label is called: "Serves", "Prep time", "Ready in". */
export const META_LABELS = {
  title: 'title|recipe(?: name)?|name',
  description: 'description|about',
  servings: 'servings?|serves|yields?|makes|portions',
  prep: 'prep(?:aration)?(?: time)?',
  cook: 'cook(?:ing)?(?: time)?|bak(?:e|ing)(?: time)?',
  total: 'total(?: time)?|ready in',
  labels: 'labels?|tags?|categories',
  source: 'source',
} as const

/**
 * The labels a head can have on one line, when a renderer joined its
 * lines: "Title: Soup Servings: 4 Prep time: 10 minutes", "Yields: 4
 * servings Bake time: 30 minutes".
 */
export const LABEL_WORDS = Object.values(META_LABELS).join('|')

/** How a chat line starts: "Here's your recipe", "Below is", "This is your". */
export const CHAT_OPENERS = String.raw`here(?:'s| is| are)\b|below\b|this is (?:your|the)\b`
/**
 * Words that start a chat line only when punctuation follows: "Sure!" but
 * not "Perfect Roast Chicken".
 */
export const CHAT_WORDS =
  'sure|okay|ok|great|perfect|absolutely|certainly|alright|awesome|of course|got it'
/** Who said a line, in a copied chat: "You said:", "ChatGPT said". */
export const CHAT_ROLES = 'you|chatgpt|claude|gemini|copilot'

/**
 * How an assistant signs off after a recipe, or offers more: "If you
 * want, I can also…", which a note opener would take for a note.
 */
export const SIGN_OFFS = [
  'enjoy',
  'bon app[eé]tit',
  'happy (?:cooking|baking)',
  'have fun',
  'let me know',
  'i hope',
  'hope you enjoy',
  'feel free',
  "if you'd like",
  'if you (?:want|like),? i can',
  'i can also',
  'you can also ask me',
  'would you like',
  'want me to',
  'do you want',
  'shall i',
].join('|')

/** How a note after the steps starts, when its heading was lost. */
export const NOTE_OPENERS = String.raw`this (?:also|recipe|dish|works)\b|you can\b|leftovers\b|store |it keeps\b|if you (?:like|prefer|want)\b`

/** Words a part's name can't start with: "Here are the ingredients" is a list's title. */
export const PART_STARTS = new Set([
  'here',
  'these',
  'this',
  'the',
  'my',
  'your',
  'our',
  'some',
  'all',
  'follow',
  'a',
  'an',
  'with',
])

/** Words that aren't a part's name: "Main ingredients" is a list's title. */
export const NOT_PARTS = new Set([
  'step-by-step',
  'detailed',
  'full',
  'main',
  'key',
  'basic',
  'easy',
  'quick',
  'simple',
  'baking',
  'cooking',
  'recipe',
])

/**
 * Verbs a step's heading starts with: "Mix the dry ingredients" says what to
 * do, so it's no list's title at all.
 */
export const STEP_VERBS = new Set([
  'add',
  'beat',
  'combine',
  'fold',
  'gather',
  'make',
  'measure',
  'mix',
  'prep',
  'prepare',
  'season',
  'sift',
  'stir',
  'whisk',
])

/** The review's warnings, in the order it shows them. */
export const WARNING_ORDER: PasteWarningCode[] = [
  'missing-amounts',
  'several-versions',
  'other-units',
  'guessed-title',
  'no-title',
  'still-missing',
  'not-given',
  'oven',
  'split-paragraph',
  'one-long-step',
  'flat',
  'notes-in-description',
  'dropped-text',
]

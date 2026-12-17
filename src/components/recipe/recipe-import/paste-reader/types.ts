import type { RecipeInput } from '@/schemas/recipe-schema'
import type { IngredientRow, StepRow } from '@/utils/types'

/** Why what was pasted can't be read as a recipe, worst first. */
export type PasteProblemCode =
  | 'too-long'
  | 'chat-link'
  | 'still-asking'
  | 'pasted-prompt'
  | 'line-too-long'
  | 'no-recipe'
  | 'no-ingredients'
  | 'no-steps'
  | 'too-many-ingredients'
  | 'too-many-steps'

/** What the review warns about in a recipe read from a paste. */
export type PasteWarningCode =
  | 'missing-amounts'
  | 'several-versions'
  | 'other-units'
  | 'guessed-title'
  | 'no-title'
  | 'still-missing'
  | 'not-given'
  | 'oven'
  | 'split-paragraph'
  | 'one-long-step'
  | 'flat'
  | 'notes-in-description'
  | 'dropped-text'

/** A warning, with what its words name. */
export type PasteWarning = {
  code: PasteWarningCode
  /** The things it names: missing amounts, or what's still missing or not given. */
  names?: string[]
  /** How many versions there were. */
  count?: number
  /** The title Feast Planner guessed. */
  title?: string
}

/** A recipe read from a paste, ready for the review. */
export type RecipeReading = {
  kind: 'recipe'
  recipe: RecipeInput
  warnings: PasteWarning[]
  /** The ingredients without an amount, by name. */
  missingAmounts: string[]
  /** Whether it was in the prompt's format, from its start line. */
  usedFormat: boolean
}

/** A paste with no recipe to review, and why. */
export type ProblemReading = {
  kind: 'problem'
  problem: PasteProblemCode
  usedFormat: boolean
}

/** One of the recipes in a paste that has several, or all of them as one. */
export type PasteChoice = {
  label: string
  reading: RecipeReading | ProblemReading
}

/** A paste with several different recipes, for the person to choose from. */
export type ChoiceReading = { kind: 'choose'; choices: PasteChoice[] }

/** What a paste reads as. */
export type PasteReading = RecipeReading | ProblemReading | ChoiceReading

/** What the paste box says when the link field sent someone there. */
export type PasteNotice = 'chat-link' | 'pasted-in-link'

/** How the paste box opens: with text to read, or with a notice. */
export type PasteOpening = { text: string } | { notice: PasteNotice }

/** What a hard problem says, and what can be done about it. */
export type ProblemWords = {
  title: string
  body: string
  /** A message for the assistant, to copy, when one helps. */
  note?: string
  /** Whether to offer the recipe prompt too. */
  offersPrompt: boolean
}

/** What a notice in the paste box says. */
export type NoticeWords = { title?: string; body: string }

/** What the missing-amounts stop says. */
export type MissingAmountsWords = {
  title: string
  body: string
  /** A message for the assistant, naming every ingredient. */
  note: string
}

/** A line of pasted text, ready to read (R5, R6). */
export type PastedLine = {
  /**
   * As shown: without Markdown's bold, italics, links, escapes or emoji, and
   * with whitespace collapsed. A heading's "#", bullets and list numbers stay.
   */
  text: string
  /** The text with curly quotes straightened, to compare with. */
  match: string
  /** The spaces it was indented by, a tab counting as 4. */
  indent: number
  /** Whether it was all bold, after any bullet or number. */
  bold: boolean
  /** The text of each bold span in it. */
  boldSpans: string[]
  /** Whether it's a Markdown rule: ---, *** or ___. */
  rule: boolean
  /** Whether it's longer than a step can be, so it was left as pasted. */
  long: boolean
}

/** The list a title starts. */
export type ListKind = 'ingredients' | 'steps'

/** A list's title, such as "Ingredients", "Method" or "Frosting ingredients". */
export type ListTitle = {
  list: ListKind
  /** The section a part's title names, as "Ingredients for the frosting" does. */
  part?: string
  /** What servings it says: "Ingredients (Serves 4)". */
  servings?: string
  /** Whether it says which units the list is in: "Ingredients (Metric)". */
  units?: boolean
}

/** Where a list starts in the lines, with its title, or none when it was found by its lines. */
export type ListStart = {
  index: number
  list: ListKind
  title?: ListTitle
}

/** The lines of one list, and the section its title names. */
export type ListBlock = {
  list: ListKind
  section?: string
  lines: PastedLine[]
}

/** A recipe found in the lines, before it's read. */
export type FoundRecipe = {
  /** The lines before its first list. */
  head: PastedLine[]
  /** The servings a list's title gave. */
  servings?: string
  blocks: ListBlock[]
  /** Whether it was between a start line and an end line. */
  marked: boolean
  /** Whether a list of the ingredients in other units was left out. */
  otherUnits?: boolean
}

/** The recipes found in the lines. */
export type FoundRecipes = {
  recipes: FoundRecipe[]
  usedFormat: boolean
  /** How many start lines there were. */
  versions: number
}

/** A label's kind. */
export type MetaKey =
  | 'title'
  | 'description'
  | 'servings'
  | 'prep'
  | 'cook'
  | 'total'
  | 'labels'
  | 'source'

/** A label and its value: "Serves 4" is servings, "4". */
export type MetaLabel = { key: MetaKey; value: string }

/** The labels found for a recipe, the first of each kind. */
export type RecipeLabels = Partial<Record<MetaKey, string>>

/** What a recipe's head says. */
export type HeadReading = {
  title: string
  /** Whether the title was guessed from a line in Title Case. */
  guessed: boolean
  description: string
  labels: RecipeLabels
}

/** What tells a short line among ingredients is a heading. */
export type HeadingContext = {
  /** The steps' lines in lower case. */
  stepTexts: Set<string>
  /** Where the list's first line is. */
  first: number
  /** Whether the list starts with a short line as its heading, as sub-lists do. */
  subLists: boolean
}

/** What an ingredient list reads as. */
export type IngredientsReading = {
  rows: IngredientRow[]
  notes: string[]
  labels: RecipeLabels
  /** Whether a line was too long to read. */
  long: boolean
}

/** What a recipe's steps, and the text after them, read as. */
export type StepsReading = {
  steps: StepRow[]
  notes: string[]
  labels: RecipeLabels
  stillMissing: string[]
  /** Whether text after the steps was left out. */
  dropped: boolean
  /** Whether a line was too long to read. */
  long: boolean
  warnings: PasteWarning[]
}

/** A recipe's parts as read, before they're shaped into a recipe (R14). */
export type RecipeParts = {
  title: string
  description: string
  notes: string[]
  servings?: string | number
  prepTime?: string | number
  cookTime?: string | number
  totalTime?: string | number
  labels: string[]
  ingredients: IngredientRow[]
  steps: StepRow[]
  stillMissing: string[]
  warnings: PasteWarning[]
  /** Whether a line in the recipe was too long to read. */
  long: boolean
}

/** What's known about a paste, besides its recipe, to check it by. */
export type PasteFacts = {
  usedFormat: boolean
  /** Whether a link to a chat with an assistant is in it. */
  chatLink: boolean
  /** Whether its last line left asks a question. */
  asking: boolean
  /** Whether the recipe prompt was taken out of it. */
  promptRemoved: boolean
  /** Whether only chat is left once the prompt was taken out. */
  onlyChat: boolean
  /** Whether a line in the recipe was too long to read. */
  longLine: boolean
  /** The reader's own warnings. */
  warnings: PasteWarning[]
}

/** What the check finds in a recipe read from a paste. */
export type PasteCheck = {
  problem?: PasteProblemCode
  warnings: PasteWarning[]
  missingAmounts: string[]
}

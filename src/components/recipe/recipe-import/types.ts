import type {
  ChoiceReading,
  PasteChoice,
  PasteNotice,
  PasteOpening,
  ProblemReading,
  RecipeReading,
} from './paste-reader/types'
import type { RecipeWarning } from '../utils/types'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/types'
import type {
  ChangeEvent,
  ClipboardEvent,
  ReactNode,
  Ref,
  RefObject,
  SubmitEvent,
} from 'react'

/**
 * What a pasted recipe was read from: an answer in our prompt's format, or a
 * recipe the person's assistant sent in a link, which are "ai drafted", or
 * any other recipe text.
 */
export type ReadFrom = 'assistant' | 'text'

export type ImportedRecipe = {
  recipe: RecipeInput
  warnings: RecipeWarning[]
  /** False when the page had no recipe details, only a title and photo. */
  found: boolean
  /**
   * Read from a paste or the person's assistant's link: each ingredient
   * needs an amount before it's saved.
   */
  readFrom?: ReadFrom
}

/** A way to add a recipe, as Add a recipe's tiles offer them. */
export type Way = 'link' | 'photos' | 'assistant' | 'write'

/** What Add a recipe shows: its tiles, or the way one of them opened. */
export type WayView = 'choose' | Exclude<Way, 'write'>

export type RecipeImportProps = {
  /**
   * With the photos it was read from, when it was read from photos. They're
   * kept in the browser only, to offer as the recipe's photo.
   */
  onImported: (result: ImportedRecipe, photosRead?: ShrunkPhoto[]) => void
  /** Continue without importing, keeping the link that was entered. */
  onManual: (url: string) => void
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
  /**
   * The way opened last, whose tile takes the focus when the tiles show
   * again. Kept by the modal, as starting over shows them anew.
   */
  opened?: Way
  /** Called as a tile opens its way. */
  onOpen: (way: Way) => void
}

export type ImportWaysProps = {
  /** The way opened last, whose tile takes the focus. None on first open. */
  opened?: Way
  onOpen: (way: Way) => void
}

export type AllWaysButtonProps = {
  /** Whether a link or photos are being read, so the tiles wait. */
  disabled: boolean
  onClick: VoidFunction
}

/** Reading a recipe from a link, as the link field shows it. */
export type LinkImport = {
  url: string
  failure?: Failure
  importing: boolean
  /** Still importing after a while, as with a slow site. */
  slow: boolean
  inputRef: RefObject<HTMLInputElement | null>
  /** Around why the link couldn't be read, which takes the focus on touch. */
  alertRef: RefObject<HTMLDivElement | null>
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
  /** Empties the link and forgets why one couldn't be read. */
  clear: VoidFunction
}

export type LinkWayProps = {
  link: LinkImport
  /** Continue without importing, keeping the link that was entered. */
  onManual: (url: string) => void
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
  onAllWays: VoidFunction
}

export type Failure = {
  message: string
  /**
   * The link that couldn't be read, when the person's browser may still get
   * its page, as when the site was slow or turned Feast Planner away.
   */
  browserLink?: string
}

/** How someone's browser can read a recipe page Feast Planner couldn't. */
export type BrowserWay =
  /** With the extension, which is installed. */
  | { kind: 'extension' }
  /** With the extension, once it's added from its store page, or the bookmark. */
  | { kind: 'add-extension'; storeUrl: string }
  /** With the bookmark, as on phones and in browsers that can't add it. */
  | { kind: 'bookmark' }

export type BrowserHintLinksProps = {
  way: BrowserWay
  /** The recipe page Feast Planner couldn't read, to open in a new tab. */
  link: string
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}

export type LinkFailureProps = {
  /** Its wrapper, which can take the focus. */
  ref?: Ref<HTMLDivElement>
  failure: Failure
  way: BrowserWay
  /** Continue without importing, keeping the link that was entered. */
  onManual: VoidFunction
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}

export type PhotoImportProps = {
  /** With the photos it was read from, to offer as the recipe's photo. */
  onImported: (result: ImportedRecipe, photosRead: ShrunkPhoto[]) => void
  onManual: () => void
  onAllWays: VoidFunction
}

/** Whether text was just copied, or the browser wouldn't let it be. */
export type CopyState = 'idle' | 'copied' | 'failed'

/**
 * What the paste box shows under Read recipe after reading it, short of the
 * review: a problem, the ingredients without an amount, or a choice of the
 * recipes in it.
 */
export type PasteOutcome =
  | ProblemReading
  | ChoiceReading
  | { kind: 'missing-amounts'; reading: RecipeReading }

/** The paste box: what's in it, and what it read. */
export type PasteRecipe = {
  text: string
  /** Why the link field sent the person here, shown under an empty box. */
  notice?: PasteNotice
  outcome?: PasteOutcome
  /** Empties the box, and forgets what it said. */
  clear: VoidFunction
  /** Changes the text, reading it at once when it was pasted into the blank box. */
  setText: (text: string) => void
  /** Reads what's in the box. */
  read: VoidFunction
  /** Opens the box from the link field, with text to read or a notice. */
  openPaste: (opening: PasteOpening) => void
  /** Carries on with one of the recipes in the paste, by its place. */
  choose: (index: number) => void
  /** Opens the review of a recipe with ingredients that need an amount. */
  addAmountsMyself: VoidFunction
  /** Empties the box once a note for the assistant is copied. */
  noteCopied: VoidFunction
}

export type AssistantImportProps = {
  paste: PasteRecipe
  /**
   * Whether a link is still being read, as when a recipe was pasted into
   * its field meanwhile, so the tiles wait.
   */
  linkReading: boolean
  onAllWays: VoidFunction
}

export type PastePanelProps = {
  paste: PasteRecipe
}

export type PasteProblemProps = {
  problem: ProblemReading
  /** Called once the note for the assistant is copied. */
  onNoteCopied: VoidFunction
}

export type MissingAmountsProps = {
  reading: RecipeReading
  onAddAmounts: VoidFunction
  /** Called once the note for the assistant is copied. */
  onNoteCopied: VoidFunction
}

export type PasteChoiceProps = {
  choices: PasteChoice[]
  onChoose: (index: number) => void
}

export type CopyBoxProps = {
  ref?: Ref<HTMLTextAreaElement>
  /** Its id and name, unique on the page. */
  name: string
  label: string
  text: string
}

export type NoteAlertProps = {
  title: string
  children: ReactNode
  /** A message for the assistant, offered to copy, when one helps. */
  note?: string
  /** Called once the note is copied. */
  onNoteCopied: VoidFunction
  /** Buttons offered before copying the note. */
  actions?: ReactNode
  /** Shown under the alert, such as a box to copy the prompt from. */
  after?: ReactNode
}

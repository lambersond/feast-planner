import type {
  ChoiceReading,
  PasteChoice,
  PasteNotice,
  PasteOpening,
  ProblemReading,
  RecipeReading,
} from './paste-reader/types'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/types'
import type { ReactNode, Ref } from 'react'

export type ImportedRecipe = {
  recipe: RecipeInput
  warnings: string[]
  /** False when the page had no recipe details, only a title and photo. */
  found: boolean
  /**
   * Written with the person's AI assistant: each ingredient needs an amount
   * before it's saved.
   */
  fromAssistant?: boolean
}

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
  failure: Failure
  way: BrowserWay
  /** Continue without importing, keeping the link that was entered. */
  onManual: VoidFunction
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}

export type WriteYourselfProps = {
  disabled: boolean
  onWrite: VoidFunction
}

export type Photo = ShrunkPhoto & { id: number }

export type PhotoImportProps = {
  /** With the photos it was read from, to offer as the recipe's photo. */
  onImported: (result: ImportedRecipe, photosRead: ShrunkPhoto[]) => void
  onManual: () => void
  /** Whether a link is being read, so photos wait. */
  disabled?: boolean
  /** Called as photos start and stop being read. */
  onReading?: (reading: boolean) => void
}

export type PhotoListProps = {
  photos: Photo[]
  disabled: boolean
  onRemove: (id: number) => void
}

/** Whether text was just copied, or the browser wouldn't let it be. */
export type CopyState = 'idle' | 'copied' | 'failed'

/**
 * What the paste box shows above the text after reading it, short of the
 * review: a problem, the ingredients without an amount, or a choice of the
 * recipes in it.
 */
export type PasteOutcome =
  | ProblemReading
  | ChoiceReading
  | { kind: 'missing-amounts'; reading: RecipeReading }

/** The paste box: whether it's open, what's in it, and what it read. */
export type PasteRecipe = {
  open: boolean
  text: string
  /** Why the link field sent the person here, shown above an empty box. */
  notice?: PasteNotice
  outcome?: PasteOutcome
  /** Opens the box, empty. */
  start: VoidFunction
  close: VoidFunction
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
  /** Whether a link or photos are being read, so this waits. */
  disabled: boolean
}

export type PastePanelProps = {
  paste: PasteRecipe
  /** Whether a link or photos are being read, so the paste waits. */
  disabled: boolean
  /** Closes the panel, putting the focus back on what opened it. */
  onClose: VoidFunction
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

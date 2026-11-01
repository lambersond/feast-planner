import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/types'

export type ImportedRecipe = {
  recipe: RecipeInput
  warnings: string[]
  /** False when the page had no recipe details, only a title and photo. */
  found: boolean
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

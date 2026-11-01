import type { RecipeInput } from '@/schemas/recipe-schema'

export type DraftRow = {
  id: number
  sourceUrl: string
  recipe: RecipeInput
  warnings: string[]
  updatedAt: Date
}

/** A draft as lists show it. */
export type DraftSummary = {
  id: number
  title: string
  sourceUrl: string
  sourceName: string
  warnings: string[]
  updatedAt: string
}

/** A draft as the recipe form opens it, like any import. */
export type DraftDetail = {
  id: number
  recipe: RecipeInput
  warnings: string[]
  found: true
}

/** What came of adding a page's recipe straight away, as the extension does. */
export type QuickAddResult =
  /** Saved as a private recipe. */
  | { status: 'added'; recipe: { id: number; title: string } }
  /** Saved before, so not saved again. */
  | { status: 'saved'; recipe: { id: number; title: string } }
  /** Missing something, so kept as a draft to finish, and why. */
  | {
      status: 'draft'
      draft: { id: number; title: string }
      problems: string[]
    }
  /** Not enough of a recipe to keep: no title, or no ingredients or steps. */
  | { status: 'none'; message: string }
  /** The page couldn't be read at all, or AI couldn't read its recipe. */
  | { status: 'failed'; error: string; message: string }

import type { ImportedRecipe } from '../recipe-import'
import type { RecipeSummary } from '@/schemas/types'
import type { tagCounts } from '@/utils/pick-meals'
import type { Ref } from 'react'

/** A recipe kept as a draft to finish, as lists show it. */
export type DraftSummary = {
  id: number
  title: string
  sourceUrl: string
  sourceName: string
  warnings: string[]
  updatedAt: string
}

/** A draft as the recipe form opens it. */
export type DraftDetail = ImportedRecipe & { id: number }

export type DraftListProps = {
  /** A draft to open straight away, as from the extension's link. */
  openId?: number
  /** Called once that draft has been opened, or couldn't be. */
  onOpened?: () => void
}

export type DraftItemProps = {
  draft: DraftSummary
  /** Whether it's being opened, so its Finish button shows it. */
  opening: boolean
  onFinish: VoidFunction
  onDiscard: VoidFunction
}

export type LibraryProps = {
  /** A draft to open straight away, as from the extension's link. */
  draftId?: number
}

export type RecipeSearchProps = {
  ref: Ref<HTMLInputElement>
  query: string
  onChange: (query: string) => void
}

export type TagButtonProps = {
  label: string
  count: number
  pressed: boolean
  onClick: VoidFunction
}

export type TagFilterProps = {
  /** Every tag on the recipes, the most used first. */
  counts: ReturnType<typeof tagCounts>
  /** How many recipes there are, for All. */
  total: number
  /** The tag chosen, or undefined for All. */
  tag?: string
  onChange: (tag?: string) => void
}

export type NoMatchesProps = {
  /** What was searched for, or nothing when only a tag is chosen. */
  search: string
  onShowAll: VoidFunction
}

/** The recipes picked while selecting them, and how to pick one. */
export type RecipeSelection = {
  picked: ReadonlySet<number>
  onToggle: (id: number) => void
}

export type RecipeListProps = {
  recipes: RecipeSummary[]
  /** Each planned recipe's status line, by recipe id. */
  planned: Map<number, string>
  /** While recipes are being selected: which are picked, and how. */
  selection?: RecipeSelection
}

export type RecipePickProps = {
  recipe: RecipeSummary
  checked: boolean
  onToggle: VoidFunction
  /** Where its checkbox sits over the recipe. */
  boxClassName: string
}

export type SelectionBarProps = {
  /** How many recipes are selected. */
  count: number
  /** How many of them the search or tag filter leaves out. */
  hidden: number
  onSelectShown: VoidFunction
  onClear: VoidFunction
  onAdd: VoidFunction
  onDone: VoidFunction
}

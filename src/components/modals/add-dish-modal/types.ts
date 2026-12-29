import type { ModalProps } from '../types'
import type { PantryItem, RecipeSummary } from '@/schemas/types'
import type { MealTime } from '@/utils/types'
import type { ReactNode } from 'react'

/** The meal to add a dish to. */
export type AddDishProps = Omit<ModalProps, 'onClose'> & MealTime

export type DishRowProps = {
  recipe: RecipeSummary
  /** Why it might seem a repeat, such as when it was last had. */
  note?: string
  /**
   * What the pantry has of what it needs, as "7 of 9 at home · Missing
   * dried oregano and lemon juice", on a line of its own.
   */
  pantryNote?: string
  /** Whether it was picked for them, so it stands out. */
  picked?: boolean
  adding: boolean
  disabled: boolean
  onAdd: VoidFunction
}

/** A recipe offered from the pantry, with what the pantry has of it. */
export type PantryPick = { recipe: RecipeSummary; note: string }

/** The pantry, as the modal loads it to count recipes against. */
export type ModalPantry =
  | { status: 'loading' }
  | { status: 'ready'; items: PantryItem[] }
  | { status: 'error' }

/**
 * From your pantry: hidden, as when nothing qualifies; loading; waiting
 * for a connection; failed; or with the recipes it offers.
 */
export type PantryPicksState =
  | { status: 'hidden' | 'loading' | 'offline' | 'error' }
  | { status: 'ready'; picks: PantryPick[] }

export type PantryPicksProps = {
  state: PantryPicksState
  /** The row for a recipe offered, with what the pantry has of it. */
  row: (recipe: RecipeSummary, pantryNote: string) => ReactNode
}

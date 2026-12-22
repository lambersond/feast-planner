import type { MealGroup, MealTime, UpcomingMeal } from '@/utils/types'
import type { Ref } from 'react'

/** Takes one recipe of a meal off the plan. */
export type RemoveMeal = (meal: UpcomingMeal) => void

/**
 * Marks every recipe of a meal cooked, which takes the meal off the plan.
 * `from` is where it was done, which is where focus goes back after Undo.
 */
export type CookMeal = (
  group: MealGroup<UpcomingMeal>,
  from: 'card' | 'menu',
) => void

/** Opens the chooser for another recipe to have with a meal. */
export type AddDish = (time: MealTime) => void

/** The meal a recipe came off, and where its More button was in the list. */
export type RemovedFrom = { key: string; index: number }

export type MealActionsMenuProps = {
  group: MealGroup<UpcomingMeal>
  /** When the meal is, such as "Dinner tonight". */
  when: string
  /** Whether the meal is over, so it can't take another dish. */
  over: boolean
  /** Whether it's being marked cooked right now. */
  cooking: boolean
  /** Recipes being taken off the plan right now. */
  removing: ReadonlySet<number>
  onCook: CookMeal
  onAddDish: AddDish
  onRemove: RemoveMeal
  /** Layout classes for the button, such as margins. */
  className?: string
}

export type UndoAlertProps = {
  /**
   * What was just done, with what to say in `message`. Something new done
   * is another object, so it shows for the whole time again, even in the
   * same words.
   */
  done: { message: string }
  /** Whether it's being put back right now. */
  undoing: boolean
  undoRef: Ref<HTMLButtonElement>
  /** Puts it back; without it, there's no Undo. */
  onUndo?: () => void
  /** Clears it once it's shown long enough; without it, it stays. */
  onClear?: () => void
}

/** Days before today, from `from` to `to`. */
export type PastDays = { from: string; to: string }

export type PastMealsStatus = 'none' | 'loading' | 'ready' | 'error'

/** A dish to make its meal's main dish, with its recipe's title. */
export type MainDishChoice = MealTime & { id: number; title: string }

export type MakeMainOptions = {
  /**
   * Shows the dish `id` as its meal's main dish, or none of the meal's
   * dishes marked without one, wherever they show.
   */
  show: (choice: MainDishChoice, id: number | undefined) => void
  /** Makes it the meal's main dish on the plan, failing as that does. */
  save: (choice: MainDishChoice) => Promise<void>
  /** What to focus once it shows as the main dish, by its id. */
  find: (id: number) => HTMLElement | null | undefined
  /** Says why it couldn't be made main, or nothing as it's tried. */
  setError: (message: string | undefined) => void
}

import type { MealPageDish, MealView } from '@/schemas/types'
import type { MealPageFrom, MealTime } from '@/utils/types'
import type { ReactNode, Ref } from 'react'

export type MealPageProps = {
  time: MealTime
  meal: MealView
  /** The dish to open on, by its id; the main dish when it's none of the meal's. */
  dishId?: number
  /** Where it was opened from, which it links back to. */
  from: MealPageFrom
}

/** Which ends of a row scrolled sideways have more of it past them. */
export type RowEdges = 'start' | 'end' | 'both'

/** A row scrolled sideways, as far as showing what's in it goes. */
export type ScrolledRow = {
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
}

/** Where something in a row scrolled sideways is, from the row's start. */
export type InRow = { offsetLeft: number; offsetWidth: number }

/** The dish after one on a meal's page, and whether it's back to the first. */
export type DishAfter = { dish: MealPageDish; first: boolean }

export type DishTabsProps = {
  dishes: readonly MealPageDish[]
  chosenId: number
  /** What the tabs are for, such as "Dishes for dinner tonight". */
  label: string
  /** The panel the tab chosen shows. */
  panelId: string
  /** A dish's tab's id. */
  tabId: (id: number) => string
  /** Notes a dish's tab, to move focus to. */
  tabRef: (id: number, tab: HTMLButtonElement | null) => void
  pinnedRef: Ref<HTMLDivElement>
  /** Chooses a dish; `focus` moves focus to its tab, as the arrow keys do. */
  onChoose: (id: number, focus?: boolean) => void
}

export type ChosenDishProps = {
  dish: MealPageDish
  /** Whether it's one of several, so a main dish and the next one matter. */
  several: boolean
  /** Whether it's the meal's main dish, of several. */
  main: boolean
  /** The dish after it, of several. */
  next?: DishAfter
  /** Whether one of the meal's dishes is being made main, till it's done. */
  making: boolean
  onMakeMain: VoidFunction
  onNext: VoidFunction
}

export type MainDishControlProps = {
  /** Whether it's the meal's main dish, which it says. */
  main: boolean
  /** Whether it can be made the main dish, when it isn't: not cooked. */
  canMake: boolean
  /** Whether one of the meal's dishes is being made main, till it's done. */
  making: boolean
  onMakeMain: VoidFunction
}

export type NextDishProps = DishAfter & { onChoose: VoidFunction }

export type NotSharedProps = {
  /** Its recipe's title. */
  title: string
  /** Whether it's the meal's main dish, said as a recipe's page says it. */
  action: ReactNode
  /** What comes after it, as after a recipe's steps. */
  after: ReactNode
}

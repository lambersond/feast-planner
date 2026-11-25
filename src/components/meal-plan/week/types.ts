import type { CookMeal, RemoveMeal } from '../types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { MealToPlan } from '@/schemas/meal-plan-schema'
import type { MealTime, UpcomingMeal } from '@/utils/types'

/**
 * Something done to one dish of the week, from its menu, given its meal's
 * dishes, `meal`.
 */
export type DishAction = (dish: UpcomingMeal, meal: UpcomingMeal[]) => void

export type WeekPageProps = {
  /** A day in the week to show; this week without. */
  start?: string
}

/** What the week's layouts share. */
export type WeekViewProps = {
  /** The week's days, Sunday to Saturday. */
  days: string[]
  /** A day's meals, or undefined while they load. */
  mealsOn: (date: string) => UpcomingMeal[] | undefined
  today: string
  now: Date
  /** The next meal on the plan, which may be another week's. */
  next?: MealTime
  /** Meals being marked cooked right now, by `mealKey`. */
  cooking: ReadonlySet<string>
  /** Dishes being taken off their meal right now: moved, or off the plan. */
  removing: ReadonlySet<number>
  /** Meals a dish is being made the main dish of right now, by `mealKey`. */
  making: ReadonlySet<string>
  onAddDish: (time: MealTime) => void
  /** Marks the dishes of a meal that's over cooked. */
  onCook: CookMeal
  /** Takes a dish of a meal that's over off the plan, from its More menu. */
  onRemove: RemoveMeal
  /** Opens the dialog to move a dish not cooked to another meal. */
  onMoveDish: DishAction
  /** Takes a dish not cooked off the plan, from its own menu, with Undo. */
  onRemoveDish: DishAction
  /** Makes a dish not cooked its meal's main dish, from its own menu. */
  onMakeMain: DishAction
  /** The plan a meal is on, as its dishes' links say. */
  planOf: (time: MealTime) => PlanScopeName | undefined
}

/** What each meal of the week shares, from the week's props. */
export type MealActions = Pick<
  WeekViewProps,
  | 'now'
  | 'next'
  | 'cooking'
  | 'removing'
  | 'making'
  | 'onAddDish'
  | 'onCook'
  | 'onRemove'
  | 'onMoveDish'
  | 'onRemoveDish'
  | 'onMakeMain'
  | 'planOf'
>

export type WeekCellProps = Omit<MealActions, 'next'> & {
  time: MealTime
  dishes: UpcomingMeal[]
  /** Whether it's the next meal on the plan. */
  isNext: boolean
  /**
   * `grid` for a cell of the week's grid, under its day and beside its meal.
   * `day` for a meal in a list of a day's meals, with its name.
   */
  variant: 'grid' | 'day'
}

export type DishesProps = Pick<
  WeekCellProps,
  | 'time'
  | 'dishes'
  | 'variant'
  | 'now'
  | 'removing'
  | 'making'
  | 'onMoveDish'
  | 'onRemoveDish'
  | 'onMakeMain'
  | 'planOf'
> & {
  /** Whether the meal can still take a dish. */
  open: boolean
}

export type OverMealMenuProps = Omit<
  WeekCellProps,
  | 'isNext'
  | 'variant'
  | 'making'
  | 'onMoveDish'
  | 'onRemoveDish'
  | 'onMakeMain'
  | 'planOf'
> & {
  className: string
}

export type WeekDayMealsProps = MealActions & {
  date: string
  meals: ReturnType<WeekViewProps['mealsOn']>
}

export type WeekDayButtonProps = {
  date: string
  /** The day's meals. */
  meals: UpcomingMeal[]
  now: Date
  /** Whether it's the day chosen. */
  pressed: boolean
  isToday: boolean
  onChoose: (date: string) => void
}

export type WeekNavProps = {
  /** The week's first day. */
  start: string
  /** The week's last day. */
  end: string
  thisWeek: boolean
}

// What was last done to the week, which Undo can put back in the week it
// was done in, while the plan it was done on shows: a meal marked cooked, a
// dish moved, or a dish taken off the plan
export type Done = {
  /** What was done, such as "Moved Chili to dinner tomorrow." */
  message: string
  week: string
  /** Whether it was before today, so not on the plan loaded from today on. */
  past: boolean
  scope?: PlanScopeName
} & (
  | { kind: 'cook'; ids: number[]; key: string }
  | {
      kind: 'move'
      id: number
      from: MealTime
      to: MealTime
      /** Whether it was its meal's main dish, which it's again moved back. */
      main: boolean
    }
  | { kind: 'remove'; meal: MealToPlan }
)

/**
 * Where focus goes once something's done or put back: Undo, a meal's More
 * button by its key, or a dish's link by its id, or else the page heading.
 */
export type FocusTarget = 'undo' | { meal: string } | { dish?: number }

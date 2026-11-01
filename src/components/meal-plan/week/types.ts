import type { CookMeal, RemoveMeal } from '../types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { MealTime, UpcomingMeal } from '@/utils/types'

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
  /** Dishes being taken off the plan right now. */
  removing: ReadonlySet<number>
  onAddDish: (time: MealTime) => void
  /** Marks the dishes of a meal that's over cooked. */
  onCook: CookMeal
  /** Takes a dish of a meal that's over off the plan. */
  onRemove: RemoveMeal
}

/** What each meal of the week shares, from the week's props. */
export type MealActions = Pick<
  WeekViewProps,
  'now' | 'next' | 'cooking' | 'removing' | 'onAddDish' | 'onCook' | 'onRemove'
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

export type DishesProps = Pick<WeekCellProps, 'dishes' | 'variant'> & {
  /** Whether the meal can still take a dish. */
  open: boolean
}

export type OverMealMenuProps = Omit<WeekCellProps, 'isNext' | 'variant'> & {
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

// The meal last marked cooked, in the week it's in, which can still be put
// back on the plan it was on
export type Cooked = {
  ids: number[]
  key: string
  message: string
  week: string
  /** Whether it was before today, so not on the plan loaded from today on. */
  past: boolean
  scope?: PlanScopeName
}

import type {
  CookMeal,
  RemoveMeal,
} from '@/components/meal-plan/upcoming-meals/types'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'
import type { MealTime } from '@/utils/meal-schedule'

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

export const isSameMeal = (a: MealTime | undefined, b: MealTime) =>
  a?.date === b.date && a.slot === b.slot

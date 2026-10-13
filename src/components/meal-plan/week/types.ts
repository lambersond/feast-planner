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
  onAddDish: (time: MealTime) => void
}

export const isSameMeal = (a: MealTime | undefined, b: MealTime) =>
  a?.date === b.date && a.slot === b.slot

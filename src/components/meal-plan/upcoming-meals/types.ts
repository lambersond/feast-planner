import type { AddDish, CookMeal, RemoveMeal } from '../types'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  DayGroup,
  MealGroup,
  MealPageLink,
  MealTime,
  UpcomingMeal,
} from '@/utils/types'
import type { Ref } from 'react'

// A meal asked about, marked cooked or taken off the plan
export type MealToMark = MealGroup<UpcomingMeal>
export type Marked = 'cooked' | 'skipped'

/** What's being done to a meal the card asks about, by `mealKey`. */
export type MarkingMeals = ReadonlyMap<string, Marked>

// Where a meal was marked cooked: the Up next card, its More menu, or the
// card asking about the days just gone
export type CookedFrom = Parameters<CookMeal>[1] | 'asked'

// What was last done, which the page says: a meal marked cooked, which can
// still be put back on the plan it was on, or one of the days just gone
// taken off the plan
export type Done = {
  message: string
  /** The plan it was on. */
  scope?: PlanScopeName
  /** The meal marked cooked, which Undo puts back. */
  cooked?: { ids: number[]; key: string; from: CookedFrom }
}

// Where focus goes once a meal is marked cooked, or put back on the plan
export type CookFocus = 'undo' | { key: string; from: CookedFrom }

// Where focus goes once a meal asked about is marked: the place its row
// was in, or the button pressed when it couldn't be
export type MarkFocus = { index: number } | { key: string; how: Marked }

export type MealDayProps = {
  day: DayGroup<UpcomingMeal>
  /** The plan the meals are on, as their dishes' links say. */
  scope?: PlanScopeName
  now: Date
  /** The meal that's up next, when it's on this day. */
  next?: MealTime
  /** Meals being taken off the plan right now. */
  removing: ReadonlySet<number>
  /** Meals being marked cooked right now, by `mealKey`. */
  cooking: ReadonlySet<string>
  onRemove: RemoveMeal
  onCook: CookMeal
  onAddDish: AddDish
}

export type AgendaMealProps = Omit<MealDayProps, 'day' | 'next'> & {
  group: MealGroup<UpcomingMeal>
  /** Whether it's the meal that's up next. */
  isNext: boolean
}

export type ComingUpProps = Omit<MealDayProps, 'day' | 'next'> & {
  days: DayGroup<UpcomingMeal>[]
  /** The meal that's up next. */
  next?: MealTime
  /** Whether only meals over earlier today are left. */
  onlyEarlier: boolean
  listRef: Ref<HTMLOListElement>
}

export type MealsToMarkProps = {
  /** The meals to ask about, the latest first. */
  groups: MealToMark[]
  /** The plan they're on, as their dishes' links say. */
  scope?: PlanScopeName
  now: Date
  marking: MarkingMeals
  /** Marks every dish of the meal cooked. */
  onCooked: (group: MealToMark) => void
  /** Takes every dish of the meal off the plan. */
  onSkipped: (group: MealToMark) => void
}

export type AskedMealProps = Omit<MealsToMarkProps, 'groups'> & {
  group: MealToMark
}

export type NextMealProps = {
  group: MealGroup<UpcomingMeal>
  /** Whether it's the meal that's up next, rather than one swiped to. */
  isNext: boolean
  /** The plan it's on, as its dishes' links say. */
  scope?: PlanScopeName
  now: Date
  /** Whether it's being marked cooked right now. */
  cooking: boolean
  onCook: CookMeal
  onAddDish: AddDish
}

export type NextMealCardsProps = Omit<
  NextMealProps,
  'group' | 'cooking' | 'isNext'
> & {
  /** The meals still to come, the next first, for a finger to swipe to. */
  comingUp: MealGroup<UpcomingMeal>[]
  /** The meal that's up next. */
  next: MealTime
  /** Meals being marked cooked right now, by `mealKey`. */
  cooking: ReadonlySet<string>
}

export type NothingPlannedProps = {
  /** Whether there are recipes to plan from yet. */
  hasRecipes: boolean
}

export type SidesProps = {
  /** The meal's other dishes, after its main one. */
  sides: UpcomingMeal[]
  /** What their links to the meal's page say besides the dish. */
  link: Omit<MealPageLink, 'dish'>
  className?: string
}

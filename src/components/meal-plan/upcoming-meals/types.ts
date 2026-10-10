import type { UpcomingMeal } from '@/hooks/use-planned-meals'

/** Takes a meal off the plan. `button` is the Remove button that was used. */
export type RemoveMeal = (meal: UpcomingMeal, button: HTMLButtonElement) => void

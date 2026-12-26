/**
 * An add that would leave more in the pantry than it can keep, with how
 * many more things it has room for.
 */
export type PantryFailure = {
  error: 'PANTRY_FULL'
  message: string
  room: number
}

/**
 * A meal on a plan that may have used something in the pantry, with its
 * recipe's title and ingredients. Its days are calendar days: the day it was
 * planned for, and once it's marked cooked, the day it was cooked.
 */
export type PlanMeal = {
  id: number
  title: string
  date: string
  cookedOn?: string
  ingredients: { quantity: string; name: string }[]
}

import type { MealTime } from '@/utils/types'

/** A meal's key, such as "2026-10-12 dinner". */
export const mealKey = ({ date, slot }: MealTime) => `${date} ${slot}`

export const isSameMeal = (a: MealTime | undefined, b: MealTime) =>
  a?.date === b.date && a.slot === b.slot

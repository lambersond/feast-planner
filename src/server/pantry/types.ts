import type { ReceiptRead } from '@/schemas/types'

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
 * What new things in the pantry are stored with, as days: seen and stored
 * on, and the day they expire, when they do.
 */
export type NewPantryRows = {
  seenOn: Date
  storedOn: Date
  expiresOn?: Date
  always: boolean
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

/**
 * Why a receipt wasn't read: the photos show no receipt, or no food on it,
 * or the day's limit, AI not being turned on or available, or anything else,
 * such as taking too long.
 */
export type ReceiptErrorCode =
  'NOT_A_RECEIPT' | 'NO_FOOD' | 'AI_LIMIT' | 'AI_UNAVAILABLE' | 'AI_FAILED'

/** The food and drink on a receipt, or why it wasn't read. */
export type ReceiptResult =
  ReceiptRead | { error: ReceiptErrorCode; message: string }

/**
 * A line of a recipe's ingredients, as it's counted against a pantry: its
 * amount, its name, and the heading of the section it's in, if any.
 */
export type RecipeLine = {
  quantity: string
  name: string
  section?: string | null
}

/**
 * The recipes in a library to count against a pantry, by id, the newest
 * first, with their lines, and whether some were left out.
 */
export type RecipesToMatch = {
  ids: number[]
  lines: (RecipeLine & { recipeId: number })[]
  partial: boolean
}

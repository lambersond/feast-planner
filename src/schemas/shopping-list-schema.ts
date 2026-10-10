import { z } from 'zod'
import { dateKeySchema } from './meal-plan-schema'

/** Makes the list from the meals planned from a day on, today for the browser. */
export const makeShoppingListSchema = z.object({ from: dateKeySchema })

export const checkItemSchema = z.object({ checked: z.boolean() })

/** One thing to buy, as the API returns it. */
export type ShoppingListItem = {
  id: number
  name: string
  /** How much the meals need altogether, such as "3 cups". */
  amount: string
  /** The recipes that need it. */
  recipes: string[]
  checked: boolean
}

export type ShoppingList = {
  /** The days it covers, from the day it was made to the last planned meal. */
  firstDay: string
  lastDay: string
  /** How many planned meals it's for. */
  meals: number
  items: ShoppingListItem[]
}

/** Someone's list, and how it compares with their plan from a day on. */
export type ShoppingListState = {
  list?: ShoppingList
  /** How many meals are planned from that day on. */
  planned: number
  /** Whether meals were added to the plan or taken off since the list was made. */
  changed: boolean
}

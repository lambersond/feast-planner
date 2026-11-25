import type { ItemUses } from '@/schemas/shopping-list-schema'

/** An ingredient of a planned recipe, listed once for each meal it's planned for. */
export type MealIngredient = {
  quantity: string
  name: string
  recipe: string
  /** The planned meal it's for. */
  meal: number
}

/** A line on the shopping list. */
export type ShoppingItem = {
  /** The same whenever the list is made, so what's checked off carries over. */
  key: string
  name: string
  /** How much the meals need altogether, such as "3 cups" or "1 cup + 2 tbsp". */
  amount: string
  /**
   * The recipes that need it, in the order they're planned, each meal's main
   * dish first.
   */
  recipes: string[]
  /** The planned meals that need it. */
  meals: number[]
}

export type NewShoppingList = {
  mealIds: number[]
  /** How many meals, counting dishes eaten together once. */
  meals: number
  firstDay: Date
  lastDay: Date
  items: {
    key: string
    name: string
    amount: string
    recipes: string[]
    mealIds: number[]
    uses: ItemUses
    checked: boolean
  }[]
}

/** Things the user adds, by name, at the positions they go in. */
export type NewAddedItem = { key: string; name: string; position: number }

/** What adding things to a list changes on it. */
export type AddedItems = {
  /** The day the list starts on, when it's new or `newShop`. */
  day: Date
  /**
   * Whether the last shop is over, so a new one starts from `day`, with no
   * meals and only what they added and hadn't checked off.
   */
  newShop: boolean
  add: NewAddedItem[]
  /** Things already added, but checked off, that they need again. */
  uncheck: number[]
}

export type ShoppingListFailure = { error: 'TOO_MANY_ITEMS'; message: string }

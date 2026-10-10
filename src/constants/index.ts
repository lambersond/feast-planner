/** How many recipes each user can make public. The rest stay private. */
export const MAX_PUBLIC_RECIPES = 3

export const RECIPE_LIMITS = {
  title: 200,
  description: 2000,
  sourceName: 120,
  url: 2048,
  minutes: 10_080,
  servings: 1000,
  tags: 20,
  tag: 40,
  ingredients: 200,
  quantity: 100,
  ingredientName: 300,
  steps: 100,
  step: 4000,
  section: 120,
} as const

/** The largest id the database's int columns hold. */
export const MAX_ID = 2_147_483_647

/** The most meals the planner picks and plans at once: three a day for a week. */
export const MAX_MEALS = 21

/** The meals of the day, in the order they're eaten. */
export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner'] as const

export type MealSlot = (typeof MEAL_SLOTS)[number]

/** How many pages AI may read for one person in a day, to keep its cost down. */
export const AI_READS_PER_DAY = 20

/**
 * How much of a page a browser may send to be imported: the parts of its
 * markup the importer reads, and its text for AI.
 */
export const PAGE_LIMITS = { html: 1_000_000, text: 100_000 } as const

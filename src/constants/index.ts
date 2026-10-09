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

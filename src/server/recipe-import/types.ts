export type ExtractedStep = {
  text: string
  section?: string
}

export type ExtractedIngredient = {
  text: string
  section?: string
}

/** Recipe data read from a page, before it is shaped into a recipe draft. */
export type ExtractedRecipe = {
  title: string
  description: string
  imageUrl: string
  sourceName: string
  canonicalUrl: string
  /** Minutes and servings are undefined when the page doesn't say. */
  prepTime?: number
  cookTime?: number
  totalTime?: number
  servings?: number
  /** Calories per serving, when the page gives them. */
  calories?: number
  tags: string[]
  ingredients: ExtractedIngredient[]
  steps: ExtractedStep[]
}

/** Which kind of markup the recipe details came from. */
export type RecipeSource = 'json-ld' | 'microdata' | 'none'

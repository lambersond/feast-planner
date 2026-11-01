import type { RecipeSummary } from '@/schemas/types'

export type RecipeRowProps = {
  recipe: RecipeSummary
  /** Such as "On your plan tomorrow", for a recipe that's coming up. */
  status?: string
  /** Load the photo straight away, for rows at the top of the page. */
  eager?: boolean
}

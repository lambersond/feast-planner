import { PrintableRecipe } from './printable-recipe'
import { RecipeDetails } from './recipe-details'
import type { RecipeDetailsProps } from './types'

/**
 * A recipe's page, and its printout, which prints in its place, from Print
 * in its actions or the browser's own Print.
 */
export function PrintableRecipeDetails(props: Readonly<RecipeDetailsProps>) {
  return (
    <PrintableRecipe recipe={props.recipe} yours={props.yourSwaps?.byLine}>
      <RecipeDetails {...props} />
    </PrintableRecipe>
  )
}

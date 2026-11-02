import { PrintProvider } from './print-provider'
import { RecipeDetails } from './recipe-details'
import { RecipePrint } from './recipe-print'
import { methodChoiceOf } from './utils'
import type { RecipeDetailsProps } from './types'

/**
 * A recipe's page, and its printout, which prints in its place, from Print
 * in its actions or the browser's own Print.
 */
export function PrintableRecipeDetails(props: Readonly<RecipeDetailsProps>) {
  const { recipe } = props
  const choice = methodChoiceOf(recipe)
  const methods = choice && { recipeId: recipe.id, ...choice }

  return (
    <PrintProvider methods={methods}>
      {/* The page, with all it floats, laid out as if this weren't here */}
      <div className='contents print:hidden'>
        <RecipeDetails {...props} />
      </div>
      <RecipePrint recipe={recipe} methods={methods} />
    </PrintProvider>
  )
}

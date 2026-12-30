import { PrintProvider } from './print-provider'
import { RecipePrint } from './recipe-print'
import { methodChoiceOf } from './utils'
import type { PrintableRecipeProps } from './types'

/**
 * A page showing a recipe, and the recipe's printout, which prints in the
 * page's place, from Print in its actions or the browser's own Print.
 */
export function PrintableRecipe({
  recipe,
  yours,
  children,
}: Readonly<PrintableRecipeProps>) {
  const choice = methodChoiceOf(recipe)
  const methods = choice && { recipeId: recipe.id, ...choice }

  return (
    <PrintProvider methods={methods}>
      {/* The page, with all it floats, laid out as if this weren't here */}
      <div className='contents print:hidden'>{children}</div>
      <RecipePrint recipe={recipe} yours={yours} methods={methods} />
    </PrintProvider>
  )
}

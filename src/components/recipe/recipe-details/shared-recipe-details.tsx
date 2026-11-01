import { RECIPE_PAGE } from './constants'
import { Ingredients } from './ingredients'
import { RecipeHeader } from './recipe-header'
import { RecipeTabs } from './recipe-tabs'
import { ShownPhoto } from './shown-photo'
import { Steps } from './steps'
import type { SharedRecipeDetailsProps } from './types'

/**
 * The recipe a share link gives, as a recipe's page shows one, read only:
 * its photo, title, who shared it, where it's from, its details, and its
 * ingredients and steps, with what the person can do with it in place of a
 * recipe's actions.
 */
export function SharedRecipeDetails({
  recipe,
  children,
}: Readonly<SharedRecipeDetailsProps>) {
  return (
    <article className={RECIPE_PAGE}>
      <RecipeHeader
        recipe={recipe}
        photo={<ShownPhoto src={recipe.imageUrl} />}
      >
        {children}
      </RecipeHeader>
      <RecipeTabs
        ingredients={<Ingredients recipe={recipe} />}
        steps={<Steps steps={recipe.steps} />}
        ingredientCount={recipe.ingredients.length}
        stepCount={recipe.steps.length}
      />
    </article>
  )
}

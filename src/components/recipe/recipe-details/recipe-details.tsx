import { ChevronLeft, Flag } from 'lucide-react'
import Link from 'next/link'
import { RecipeActions } from '../recipe-actions'
import { canEdit } from '../utils/recipe-access'
import { RECIPE_PAGE } from './constants'
import { CookingMode } from './cooking-mode'
import { Ingredients } from './ingredients'
import { PhotoBusyProvider } from './photo-busy-provider'
import { RecipeHeader } from './recipe-header'
import { RecipePhoto } from './recipe-photo'
import { RecipeTabs } from './recipe-tabs'
import { ShownStepCount } from './shown-step-count'
import { Steps } from './steps'
import { countsOf, methodChoiceOf, reportLink } from './utils'
import type { RecipeDetailsProps } from './types'

/**
 * A recipe's photo, details, ingredients and steps, saying whose it is when
 * it's another household member's, or who shared it when it's a copy, with
 * Cooking mode to keep the screen on.
 */
export function RecipeDetails({
  recipe,
  isAuthor,
  signedIn,
}: Readonly<RecipeDetailsProps>) {
  const choice = methodChoiceOf(recipe)
  // The way chosen is remembered on this device, by the recipe
  const methods = choice && { recipeId: recipe.id, ...choice }
  const stepCount = choice ? (
    <ShownStepCount
      recipeId={recipe.id}
      counts={countsOf(choice)}
      defaultMethod={choice.defaultMethod}
    />
  ) : (
    recipe.steps.length
  )

  return (
    <>
      <article className={RECIPE_PAGE}>
        <div className='flex flex-col gap-4 md:gap-6'>
          {signedIn && (
            <Link
              href='/my-recipes'
              className='-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-lg pr-2 font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
            >
              <ChevronLeft aria-hidden className='size-5' />
              My recipes
            </Link>
          )}
          <PhotoBusyProvider>
            <RecipeHeader
              recipe={recipe}
              photo={
                <RecipePhoto
                  recipeId={recipe.id}
                  imageUrl={recipe.imageUrl}
                  canEdit={canEdit(recipe)}
                />
              }
            >
              <RecipeActions recipe={recipe} isAuthor={isAuthor} />
            </RecipeHeader>
          </PhotoBusyProvider>
        </div>

        <RecipeTabs
          ingredients={<Ingredients recipe={recipe} />}
          steps={<Steps steps={recipe.steps} methods={methods} />}
          ingredientCount={recipe.ingredients.length}
          stepCount={stepCount}
        />

        {recipe.public && !isAuthor && (
          <a
            href={reportLink(recipe)}
            className='-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg pr-2 text-sm font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            <Flag aria-hidden className='size-4' />
            Report this recipe
          </a>
        )}
      </article>
      {/* A new recipe starts with it off, letting the screen go off again */}
      <CookingMode key={recipe.id} signedIn={signedIn} />
    </>
  )
}

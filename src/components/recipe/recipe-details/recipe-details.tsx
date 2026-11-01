import { ChevronLeft, Flag } from 'lucide-react'
import Link from 'next/link'
import { CookingMode } from './cooking-mode'
import { Ingredients } from './ingredients'
import { PhotoBusyProvider } from './photo-busy-provider'
import { RecipeHeader } from './recipe-header'
import { RecipeTabs } from './recipe-tabs'
import { ShownStepCount } from './shown-step-count'
import { Steps } from './steps'
import { countsOf, methodChoiceOf, reportLink } from './utils'
import type { RecipeDetailsProps } from './types'

/**
 * A recipe's photo, details, ingredients and steps, saying whose it is when
 * it's another household member's, with Cooking mode to keep the screen on.
 */
export function RecipeDetails({
  recipe,
  isAuthor,
  signedIn,
}: Readonly<RecipeDetailsProps>) {
  const choice = methodChoiceOf(recipe)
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
      <article className='flex w-full max-w-6xl flex-col gap-8 pt-4 md:gap-14 md:pt-8'>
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
            <RecipeHeader recipe={recipe} isAuthor={isAuthor} />
          </PhotoBusyProvider>
        </div>

        <RecipeTabs
          ingredients={<Ingredients recipe={recipe} />}
          steps={<Steps recipe={recipe} choice={choice} />}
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

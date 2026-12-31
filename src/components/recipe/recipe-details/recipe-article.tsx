import { Flag } from 'lucide-react'
import { RecipeActions } from '../recipe-actions'
import { canEdit } from '../utils/recipe-access'
import { RECIPE_PAGE } from './constants'
import { Ingredients } from './ingredients'
import { PhotoBusyProvider } from './photo-busy-provider'
import { RecipeHeader } from './recipe-header'
import { RecipePhoto } from './recipe-photo'
import { RecipeTabs } from './recipe-tabs'
import { ShownStepCount } from './shown-step-count'
import { Steps } from './steps'
import { SwapIdeasPanel } from './swap-ideas-panel'
import {
  countsOf,
  ideaLines,
  ideasAbout,
  methodChoiceOf,
  reportLink,
} from './utils'
import { YourSwaps } from './your-swaps'
import type { RecipeArticleProps } from './types'

/**
 * A recipe's photo, details, ingredients and steps, saying whose it is when
 * it's another household member's, or who shared it when it's a copy, with
 * what can be done with it, wherever it's shown: on its own page, or as a
 * dish of a meal's. The swaps the person's kitchen keeps for it show under
 * their lines, and are changed at the foot of its ingredients, with swap
 * ideas from AI to keep as theirs when it needs something.
 */
export function RecipeArticle({
  recipe,
  isAuthor,
  yourSwaps,
  titleLevel,
  above,
  action,
  after,
}: Readonly<RecipeArticleProps>) {
  // Its parts' headings are one under its title's
  const level = titleLevel === 2 ? 3 : 2
  const choice = methodChoiceOf(recipe)
  // The way chosen is remembered on this device, by the recipe
  const methods = choice && { recipeId: recipe.id, ...choice }
  // Ideas can be kept only for something the recipe needs
  const hasNeeds = yourSwaps !== undefined && yourSwaps.needs.length > 0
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
    <article className={RECIPE_PAGE}>
      <div className='flex flex-col gap-4 md:gap-6'>
        {above}
        <PhotoBusyProvider>
          <RecipeHeader
            recipe={recipe}
            titleLevel={titleLevel}
            photo={
              <RecipePhoto
                recipeId={recipe.id}
                imageUrl={recipe.imageUrl}
                canEdit={canEdit(recipe)}
              />
            }
          >
            <RecipeActions recipe={recipe} isAuthor={isAuthor}>
              {action}
            </RecipeActions>
          </RecipeHeader>
        </PhotoBusyProvider>
      </div>

      <RecipeTabs
        ingredients={
          <Ingredients recipe={recipe} level={level} yours={yourSwaps?.byLine}>
            {yourSwaps && (
              <YourSwaps
                recipeId={recipe.id}
                view={yourSwaps}
                editable={canEdit(recipe)}
                level={level}
              />
            )}
            {hasNeeds && (
              <SwapIdeasPanel
                // Its answers are for the lines as they were asked about
                key={ideasAbout(recipe)}
                recipeId={recipe.id}
                lines={ideaLines(recipe.ingredients)}
                lineCount={recipe.ingredients.length}
                yourSwaps={yourSwaps}
                level={level}
              />
            )}
          </Ingredients>
        }
        steps={<Steps steps={recipe.steps} methods={methods} level={level} />}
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
      {after}
    </article>
  )
}

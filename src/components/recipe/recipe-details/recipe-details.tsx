import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { CookingMode } from './cooking-mode'
import { RecipeArticle } from './recipe-article'
import type { RecipeDetailsProps } from './types'

/**
 * A recipe's page: its photo, details, ingredients and steps, saying whose
 * it is when it's another household member's, or who shared it when it's a
 * copy, with the swaps the person's kitchen keeps for it, and Cooking mode
 * to keep the screen on.
 */
export function RecipeDetails({
  recipe,
  isAuthor,
  signedIn,
  yourSwaps,
}: Readonly<RecipeDetailsProps>) {
  return (
    <>
      <RecipeArticle
        recipe={recipe}
        isAuthor={isAuthor}
        yourSwaps={yourSwaps}
        above={
          signedIn && (
            <Link
              href='/my-recipes'
              className='-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-lg pr-2 font-semibold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
            >
              <ChevronLeft aria-hidden className='size-5' />
              My recipes
            </Link>
          )
        }
      />
      {/* A new recipe starts with it off, letting the screen go off again */}
      <CookingMode key={recipe.id} signedIn={signedIn} />
    </>
  )
}

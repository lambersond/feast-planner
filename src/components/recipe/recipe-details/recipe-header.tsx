import { ExternalLink, UserRound } from 'lucide-react'
import { whose } from '../added-by'
import { RecipeActions } from '../recipe-actions'
import { siteOf } from '../utils/source-site'
import { Facts } from './facts'
import { RecipePhoto } from './recipe-photo'
import type { RecipeHeaderProps } from './types'

/**
 * The top of a recipe's page: its photo, title, whose it is when it's
 * another household member's, where it's from, its details and tags, and
 * what can be done with it.
 */
export function RecipeHeader({
  recipe,
  isAuthor,
}: Readonly<RecipeHeaderProps>) {
  return (
    <header className='flex flex-col gap-5 md:flex-row md:flex-wrap md:gap-10'>
      <RecipePhoto
        recipeId={recipe.id}
        imageUrl={recipe.imageUrl}
        isAuthor={isAuthor}
      />
      <div className='flex min-w-0 flex-col gap-3 md:flex-[999_1_26rem] md:gap-4.5'>
        <h1 className='font-display text-[2rem] leading-tight text-balance md:text-5xl lg:text-[3.5rem] lg:leading-[1.04]'>
          {recipe.title}
        </h1>
        {recipe.addedBy && (
          // Another household member's, which only they can change
          <p className='-mt-1 flex items-center gap-1.5 font-semibold text-text-secondary md:-mt-2'>
            <UserRound aria-hidden className='size-4 shrink-0' />
            {`${whose(recipe.addedBy)} recipe`}
          </p>
        )}
        {recipe.sourceUrl && (
          <p className='text-text-secondary'>
            From{' '}
            <a
              href={recipe.sourceUrl}
              target='_blank'
              rel='noopener noreferrer'
              className='inline-flex items-center gap-1 font-semibold text-primary hover:underline'
            >
              {recipe.sourceName || siteOf(recipe.sourceUrl)}
              <ExternalLink aria-hidden className='size-3.5' />
            </a>
          </p>
        )}
        {recipe.description && (
          <p className='max-w-[60ch] leading-relaxed text-text-primary/90 md:text-lg'>
            {recipe.description}
          </p>
        )}
        <Facts recipe={recipe} />
        {recipe.tags.length > 0 && (
          <ul className='flex flex-wrap gap-2' aria-label='Tags'>
            {recipe.tags.map(tag => (
              <li
                key={tag}
                className='rounded-full bg-tertiary px-3 py-1 text-sm text-text-primary/90'
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
        <RecipeActions recipe={recipe} isAuthor={isAuthor} />
      </div>
    </header>
  )
}

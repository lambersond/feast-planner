import { memo } from 'react'
import Link from 'next/link'
import { AddedBy } from '../added-by'
import { RecipeActionsMenu } from '../recipe-actions-menu'
import { RecipePicture } from '../recipe-picture'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { RecipeRowProps } from './types'

/**
 * A recipe on one line, for phones: its photo, title, whose it is when it's
 * another member's, time and status, with the same More menu as the card.
 */
function _RecipeRow({
  recipe,
  status,
  readonly = false,
  eager = false,
}: Readonly<RecipeRowProps>) {
  const time = formatMinutes(totalMinutes(recipe))

  return (
    <article className='relative flex min-h-22 items-center gap-3.5 py-3'>
      <div className='relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-tertiary text-text-tertiary'>
        <RecipePicture
          src={recipe.imageUrl}
          loading={eager ? 'eager' : 'lazy'}
          sizes='64px'
          iconClassName='size-6'
        />
      </div>
      <div className='min-w-0 flex-1'>
        <h2 className='line-clamp-2 font-display text-lg leading-snug text-text-primary'>
          {/* The link covers the whole row, though not while it's read-only,
          as while recipes are selected, for it not to be opened by mistake */}
          {readonly ? (
            recipe.title
          ) : (
            <Link
              href={`/recipes/${recipe.id}`}
              className='after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary'
            >
              {recipe.title}
            </Link>
          )}
        </h2>
        <AddedBy addedBy={recipe.addedBy} />
        {time && <p className='text-sm text-text-secondary'>{time}</p>}
        {status && (
          <p className='text-sm font-semibold text-primary'>{status}</p>
        )}
      </div>
      {!readonly && (
        <RecipeActionsMenu
          recipe={recipe}
          className='relative text-text-secondary hover:bg-hover hover:text-text-primary data-[state=open]:bg-hover'
        />
      )}
    </article>
  )
}

export const RecipeRow = memo(_RecipeRow)

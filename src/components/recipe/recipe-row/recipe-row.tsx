import { memo } from 'react'
import { CookingPot } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { RecipeActionsMenu } from '../recipe-actions-menu'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import type { RecipeSummary } from '@/schemas/recipe-schema'

type RecipeRowProps = {
  recipe: RecipeSummary
  /** Such as "On your plan tomorrow", for a recipe that's coming up. */
  status?: string
  /** Load the photo straight away, for rows at the top of the page. */
  eager?: boolean
}

/**
 * A recipe on one line, for phones: its photo, title, time and status,
 * with the same More menu as the card.
 */
function _RecipeRow({
  recipe,
  status,
  eager = false,
}: Readonly<RecipeRowProps>) {
  const time = formatMinutes(totalMinutes(recipe))

  return (
    <article className='relative flex min-h-22 items-center gap-3.5 py-3'>
      <div className='relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-tertiary text-text-tertiary'>
        {recipe.imageUrl ? (
          <Image
            src={recipe.imageUrl}
            alt=''
            fill
            loading={eager ? 'eager' : 'lazy'}
            sizes='64px'
            className='object-cover'
          />
        ) : (
          <CookingPot className='size-6' />
        )}
      </div>
      <div className='min-w-0 flex-1'>
        <h2 className='line-clamp-2 font-display text-lg leading-snug text-text-primary'>
          {/* The link covers the whole row */}
          <Link
            href={`/recipes/${recipe.id}`}
            className='after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary'
          >
            {recipe.title}
          </Link>
        </h2>
        {time && <p className='text-sm text-text-secondary'>{time}</p>}
        {status && (
          <p className='text-sm font-semibold text-primary'>{status}</p>
        )}
      </div>
      <RecipeActionsMenu
        recipe={recipe}
        className='relative text-text-secondary hover:bg-hover hover:text-text-primary data-[state=open]:bg-hover'
      />
    </article>
  )
}

export const RecipeRow = memo(_RecipeRow)

import clsx from 'clsx'
import { CalendarPlus } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/common'
import { atHomePhrase } from '@/components/pantry-suggestions/utils'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import type { SuggestionLineProps } from './types'

// Use soon's lines, under the thing they use, are smaller than What you can
// make's cards
const LOOKS = {
  sm: {
    line: 'items-center',
    picture: 'size-10',
    sizes: '40px',
    icon: 'size-4',
    title: 'font-medium',
  },
  md: {
    line: 'items-start',
    picture: 'size-12',
    sizes: '48px',
    icon: 'size-5',
    title: 'font-semibold',
  },
}

/**
 * A recipe suggested from the pantry: its picture, its title, linking to
 * it, how much of it is at home, and Plan it.
 */
export function SuggestionLine({
  suggestion,
  size,
  onPlan,
}: Readonly<SuggestionLineProps>) {
  const { recipe } = suggestion
  const look = LOOKS[size]

  return (
    <div className={clsx('flex gap-3', look.line)}>
      <div
        className={clsx(
          'relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary',
          look.picture,
        )}
      >
        <RecipePicture
          src={recipe.imageUrl}
          sizes={look.sizes}
          iconClassName={look.icon}
        />
      </div>
      <div className='min-w-0 flex-1'>
        {/* Titles can be long without a space */}
        <Link
          href={`/recipes/${recipe.id}`}
          className={clsx(
            'flex min-h-11 items-center text-text-primary wrap-anywhere hover:underline',
            look.title,
          )}
        >
          {recipe.title}
        </Link>
        <p className='text-sm text-text-secondary'>
          {atHomePhrase(suggestion)}
        </p>
      </div>
      <Button
        variant='secondary'
        icon={CalendarPlus}
        aria-label={`Plan it: ${recipe.title}`}
        onClick={onPlan}
      >
        Plan it
      </Button>
    </div>
  )
}

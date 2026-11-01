import { CalendarPlus } from 'lucide-react'
import Link from 'next/link'
import { IconButton } from '@/components/common'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import type { DishRowProps } from './types'

/**
 * A dish that was cooked, with its picture, linked to its recipe with a way
 * to plan it again while the recipe is in the library.
 */
export function DishRow({ dish, onPlan }: Readonly<DishRowProps>) {
  const { recipe } = dish

  return (
    <li className='flex min-h-14 items-center gap-3 px-3 py-2'>
      <div className='relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
        <RecipePicture
          src={recipe?.imageUrl ?? ''}
          sizes='36px'
          iconClassName='size-4'
        />
      </div>
      {recipe ? (
        <>
          <Link
            href={`/recipes/${recipe.id}`}
            className='line-clamp-2 min-w-0 flex-1 font-medium text-text-primary hover:underline'
          >
            {recipe.title}
          </Link>
          <IconButton
            icon={CalendarPlus}
            tooltip='Add to plan'
            label={`Add ${recipe.title} to the plan again`}
            intent='text-secondary'
            onClick={() => onPlan(recipe)}
          />
        </>
      ) : (
        // Out of sight, so there's no page to open or recipe to plan
        <p className='line-clamp-2 min-w-0 flex-1 font-medium text-text-primary'>
          {dish.title}
        </p>
      )}
    </li>
  )
}

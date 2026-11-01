import clsx from 'clsx'
import { Check } from 'lucide-react'
import Link from 'next/link'
import type { DishesProps } from './types'

/** A meal's dishes in the week, each linked, with a tick once it's cooked. */
export function Dishes({ dishes, open, variant }: Readonly<DishesProps>) {
  return (
    <ul className='flex flex-col gap-1'>
      {dishes.map(dish => (
        <li
          key={dish.id}
          className={clsx(
            'flex items-start gap-1.5',
            variant === 'day' && 'min-h-10 items-center',
          )}
        >
          {dish.cookedOn && (
            <Check
              aria-hidden
              strokeWidth={2.75}
              className='mt-0.5 size-4 shrink-0 text-success'
            />
          )}
          <Link
            href={`/recipes/${dish.recipe.id}`}
            className={clsx(
              'line-clamp-3 min-w-0 font-display leading-snug hover:underline',
              variant === 'grid' ? 'text-base' : 'text-lg',
              dish.cookedOn && 'text-text-tertiary',
              !dish.cookedOn &&
                (open ? 'text-text-primary' : 'text-text-secondary'),
            )}
          >
            {dish.cookedOn && <span className='sr-only'>Cooked: </span>}
            {dish.recipe.title}
          </Link>
        </li>
      ))}
    </ul>
  )
}

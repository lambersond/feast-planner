import clsx from 'clsx'
import { Check } from 'lucide-react'
import Link from 'next/link'
import { DishMenu } from './dish-menu'
import { dishMenuHeading, getsDishMenu } from './utils'
import type { DishesProps } from './types'

/**
 * A meal's dishes in the week, each linked, with a tick once it's cooked.
 * Each dish not cooked has a menu to move it or take it off the plan.
 */
export function Dishes({
  time,
  dishes,
  open,
  variant,
  now,
  removing,
  onMoveDish,
  onRemoveDish,
}: Readonly<DishesProps>) {
  return (
    <ul className='flex flex-col gap-1'>
      {dishes.map(dish => {
        const link = clsx(
          'line-clamp-3 min-w-0 font-display leading-snug hover:underline',
          variant === 'grid' ? 'text-base' : 'text-lg',
          dish.cookedOn && 'text-text-tertiary',
          !dish.cookedOn &&
            (open ? 'text-text-primary' : 'text-text-secondary'),
        )
        return (
          <li
            key={dish.id}
            className={clsx(
              'flex items-start gap-1.5',
              variant === 'day' && 'min-h-10 items-center',
            )}
          >
            {getsDishMenu(dish) ? (
              <DishMenu
                dish={dish}
                heading={dishMenuHeading(dish.recipe.title, time, now)}
                busy={removing.has(dish.id)}
                className={link}
                onMove={onMoveDish}
                onRemove={onRemoveDish}
              />
            ) : (
              <>
                <Check
                  aria-hidden
                  strokeWidth={2.75}
                  className='mt-0.5 size-4 shrink-0 text-success'
                />
                <Link href={`/recipes/${dish.recipe.id}`} className={link}>
                  <span className='sr-only'>Cooked: </span>
                  {dish.recipe.title}
                </Link>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

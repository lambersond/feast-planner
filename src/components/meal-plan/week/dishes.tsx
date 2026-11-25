import clsx from 'clsx'
import { Check, Star } from 'lucide-react'
import Link from 'next/link'
import { mealKey } from '../utils/meals'
import { DishMenu } from './dish-menu'
import { dishMenuHeading, getsDishMenu } from './utils'
import { showsAsMain } from '@/utils/main-dish'
import { dishHref } from '@/utils/meal-page'
import type { DishesProps } from './types'

/**
 * A meal's dishes in the week, its main dish first, starred when it has
 * others, each linked: to the meal's page when it has more than one, or to
 * its recipe. A dish cooked has a tick. Each dish not cooked has a menu to
 * make it the main dish, where it isn't, move it or take it off the plan.
 */
export function Dishes({
  time,
  dishes,
  open,
  variant,
  now,
  removing,
  making,
  planOf,
  onMoveDish,
  onRemoveDish,
  onMakeMain,
}: Readonly<DishesProps>) {
  const link = { scope: planOf(time), from: 'week' } as const
  const several = dishes.length > 1
  // While one of its dishes is made main, its menus wait, as one is moved
  const makingMain = making.has(mealKey(time))

  return (
    <ul className='flex flex-col gap-1'>
      {dishes.map(dish => {
        const href = dishHref(dish, dishes.length, link)
        const main = showsAsMain(dish, dishes)
        const menu = getsDishMenu(dish)
        const makeMain = several && !main ? onMakeMain : undefined
        const className = clsx(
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
            {!menu && (
              <Check
                aria-hidden
                strokeWidth={2.75}
                className='mt-0.5 size-4 shrink-0 text-success'
              />
            )}
            {main && (
              <Star
                aria-hidden
                className='mt-0.5 size-4 shrink-0 fill-current text-primary'
              />
            )}
            {menu ? (
              <DishMenu
                dish={dish}
                href={href}
                main={main}
                heading={dishMenuHeading(dish.recipe.title, time, now)}
                busy={makingMain || removing.has(dish.id)}
                className={className}
                onMove={moved => onMoveDish(moved, dishes)}
                onRemove={removed => onRemoveDish(removed, dishes)}
                onMakeMain={makeMain && (chosen => makeMain(chosen, dishes))}
              />
            ) : (
              <Link href={href} className={className}>
                <span className='sr-only'>Cooked: </span>
                {dish.recipe.title}
                {main && <span className='sr-only'>, main dish</span>}
              </Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}

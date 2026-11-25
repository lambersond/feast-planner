import clsx from 'clsx'
import Link from 'next/link'
import { MealActionsMenu } from '../meal-actions-menu'
import { mealKey } from '../utils/meals'
import { Sides } from './sides'
import { dishHref } from '@/utils/meal-page'
import { isMealOver, mealWhen, SLOT_LABELS } from '@/utils/meal-schedule'
import type { AgendaMealProps } from './types'

/**
 * One meal of a day on the agenda, its dishes linked to its page, or with
 * one dish, to its recipe, with its More menu, dimmed once it's over or
 * while it's being marked cooked or a recipe taken off.
 */
export function AgendaMeal({
  group,
  scope,
  now,
  isNext,
  removing,
  cooking,
  onRemove,
  onCook,
  onAddDish,
}: Readonly<AgendaMealProps>) {
  const over = isMealOver(group, now)
  const key = mealKey(group)
  const [main, ...sides] = group.meals
  const link = { scope, from: 'plan' } as const
  const busy =
    cooking.has(key) || group.meals.some(meal => removing.has(meal.id))

  return (
    <li
      className={clsx(
        'flex min-h-15 items-center gap-3 transition-opacity sm:gap-4',
        (over || busy) && 'opacity-60',
      )}
    >
      <div className='flex min-w-0 flex-1 flex-col py-1.5 sm:flex-row sm:items-center sm:gap-4'>
        <p className='flex items-center gap-2 text-sm font-semibold text-text-secondary sm:w-24 sm:shrink-0 sm:flex-col sm:items-start sm:gap-1'>
          {SLOT_LABELS[group.slot]}
          {isNext && (
            <span className='rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary'>
              Up next
            </span>
          )}
        </p>
        <div className='min-w-0'>
          <Link
            href={dishHref(main, group.meals.length, link)}
            className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline sm:text-xl'
          >
            {main.recipe.title}
          </Link>
          <Sides
            sides={sides}
            link={link}
            className='text-sm text-text-secondary sm:text-base'
          />
        </div>
      </div>
      <MealActionsMenu
        group={group}
        when={mealWhen(group, now)}
        over={over}
        cooking={cooking.has(key)}
        removing={removing}
        onCook={onCook}
        onAddDish={onAddDish}
        onRemove={onRemove}
      />
    </li>
  )
}

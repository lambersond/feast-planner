import { Check } from 'lucide-react'
import Link from 'next/link'
import { mealKey } from '../utils/meals'
import { Sides } from './sides'
import { Button } from '@/components/common'
import { dishHref } from '@/utils/meal-page'
import {
  mealName,
  recentDayName,
  shortDate,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { AskedMealProps } from './types'

/**
 * A meal of the days just gone that the card asks about, its dishes linked
 * to its page, or with one dish, to its recipe, with its Cooked and Didn’t
 * cook buttons, which carry the meal's key.
 */
export function AskedMeal({
  group,
  scope,
  now,
  marking,
  onCooked,
  onSkipped,
}: Readonly<AskedMealProps>) {
  const key = mealKey(group)
  const name = mealName(group, now)
  const doing = marking.get(key)
  const [main, ...sides] = group.meals
  const link = { scope, from: 'plan' } as const

  return (
    <li className='flex flex-wrap items-center gap-x-4 gap-y-2 py-3'>
      <div className='min-w-0 flex-[1_1_14rem]'>
        <p className='flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-text-secondary'>
          <span className='text-text-primary'>
            {recentDayName(group.date, now)}
          </span>
          <span className='text-xs font-medium'>{shortDate(group.date)}</span>
          <span>{SLOT_LABELS[group.slot]}</span>
        </p>
        <Link
          href={dishHref(main, group.meals.length, link)}
          className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline'
        >
          {main.recipe.title}
        </Link>
        <Sides
          sides={sides}
          link={link}
          className='text-sm text-text-secondary'
        />
      </div>
      <div className='flex flex-wrap gap-2'>
        <Button
          icon={Check}
          loading={doing === 'cooked'}
          disabled={doing !== undefined}
          data-cooked={key}
          aria-label={`Cooked: ${name}`}
          onClick={() => onCooked(group)}
        >
          Cooked
        </Button>
        <Button
          variant='ghost'
          loading={doing === 'skipped'}
          disabled={doing !== undefined}
          data-skipped={key}
          aria-label={`Didn’t cook ${name}`}
          onClick={() => onSkipped(group)}
        >
          Didn’t cook
        </Button>
      </div>
    </li>
  )
}

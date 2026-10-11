import { useId } from 'react'
import clsx from 'clsx'
import { Check, CookingPot, Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type AddDish, type CookMeal, mealKey, type RemoveMeal } from './types'
import { Button, IconButton } from '@/components/common'
import {
  type DayGroup,
  dayName,
  isMealOver,
  type MealTime,
  mealWhen,
  shortDate,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

type MealDayProps = {
  day: DayGroup<UpcomingMeal>
  now: Date
  /** The meal that's up next, when it's on this day. */
  next?: MealTime
  /** Meals being taken off the plan right now. */
  removing: ReadonlySet<number>
  /** Meals being marked cooked right now, by `mealKey`. */
  cooking: ReadonlySet<string>
  onRemove: RemoveMeal
  onCook: CookMeal
  onAddDish: AddDish
}

/** One day of the plan, meal by meal. Meals already over are dimmed. */
export function MealDay({
  day,
  now,
  next,
  removing,
  cooking,
  onRemove,
  onCook,
  onAddDish,
}: Readonly<MealDayProps>) {
  const headingId = useId()

  return (
    <li className='flex'>
      <section
        aria-labelledby={headingId}
        className='flex w-full flex-col gap-4 rounded-2xl border border-border-light bg-card p-4 shadow-card'
      >
        <h3
          id={headingId}
          className='flex items-baseline justify-between gap-2'
        >
          <span className='text-lg font-bold text-text-primary'>
            {dayName(day.date, now)}
          </span>{' '}
          <span className='text-sm text-text-secondary'>
            {shortDate(day.date)}
          </span>
        </h3>
        <ul className='flex flex-col gap-4'>
          {day.slots.map(group => {
            const isNext = next?.slot === group.slot && next.date === group.date
            const when = mealWhen(group, now)
            const over = isMealOver(group, now)
            const key = mealKey(group)
            return (
              <li key={group.slot} className={clsx({ 'opacity-60': over })}>
                <p className='flex h-5 items-center gap-2 text-[10px] font-semibold tracking-widest text-text-secondary uppercase'>
                  {SLOT_LABELS[group.slot]}
                  {isNext && (
                    <span className='rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold tracking-normal text-primary normal-case'>
                      Up next
                    </span>
                  )}
                </p>
                <ul className='mt-2 flex flex-col gap-2'>
                  {group.meals.map(meal => (
                    <li key={meal.id} className='flex items-center gap-3'>
                      <div className='relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
                        {meal.recipe.imageUrl ? (
                          <Image
                            src={meal.recipe.imageUrl}
                            alt=''
                            fill
                            sizes='40px'
                            className='object-cover'
                          />
                        ) : (
                          <CookingPot className='size-5' />
                        )}
                      </div>
                      <Link
                        href={`/recipes/${meal.recipe.id}`}
                        className='line-clamp-2 min-w-0 flex-1 font-medium text-text-primary hover:underline'
                      >
                        {meal.recipe.title}
                      </Link>
                      <IconButton
                        icon={X}
                        tooltip='Remove from plan'
                        label={`Remove ${meal.recipe.title} from ${when}`}
                        intent='normal'
                        disabled={removing.has(meal.id)}
                        onClick={event => onRemove(meal, event.currentTarget)}
                      />
                    </li>
                  ))}
                </ul>
                <div className='mt-2 flex flex-wrap gap-1'>
                  <Button
                    variant='ghost'
                    size='sm'
                    icon={Check}
                    loading={cooking.has(key)}
                    data-cook={key}
                    aria-label={`Mark cooked: ${when}`}
                    onClick={() => onCook(group)}
                  >
                    Mark cooked
                  </Button>
                  {/* A meal that's over is done with */}
                  {!over && (
                    <Button
                      variant='ghost'
                      size='sm'
                      icon={Plus}
                      aria-label={`Add a dish to ${when}`}
                      onClick={() => onAddDish(group)}
                    >
                      Add a dish
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </li>
  )
}

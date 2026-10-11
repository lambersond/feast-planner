import { useId } from 'react'
import { BookOpen, Check, Clock, CookingPot, Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { type AddDish, type CookMeal, mealKey } from './types'
import { Button, buttonStyles } from '@/components/common'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { type MealGroup, mealWhen } from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

type NextMealProps = {
  group: MealGroup<UpcomingMeal>
  now: Date
  /** Whether it's being marked cooked right now. */
  cooking: boolean
  onCook: CookMeal
  onAddDish: AddDish
}

/** The next meal, front and centre, with any other recipes for it. */
export function NextMeal({
  group,
  now,
  cooking,
  onCook,
  onAddDish,
}: Readonly<NextMealProps>) {
  const headingId = useId()
  const [{ recipe }, ...sides] = group.meals
  const time = formatMinutes(totalMinutes(recipe))
  const href = `/recipes/${recipe.id}`
  const when = mealWhen(group, now)

  return (
    <section
      aria-labelledby={headingId}
      className='overflow-hidden rounded-2xl border border-primary/50 bg-card shadow-card'
    >
      <div className='grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
        <div className='relative grid aspect-video place-items-center bg-tertiary text-text-tertiary sm:aspect-auto sm:min-h-64'>
          {recipe.imageUrl ? (
            <Image
              src={recipe.imageUrl}
              alt=''
              fill
              preload
              sizes='(min-width: 1152px) 460px, (min-width: 640px) 40vw, 100vw'
              className='object-cover'
            />
          ) : (
            <CookingPot className='size-16' />
          )}
        </div>
        <div className='flex flex-col gap-2 p-5 sm:p-6'>
          <h2
            id={headingId}
            className='text-xs font-semibold tracking-widest text-primary uppercase'
          >
            Up next
          </h2>
          <p className='text-sm font-medium text-text-secondary'>{when}</p>
          <h3 className='text-2xl leading-tight font-bold text-text-primary sm:text-3xl'>
            <Link href={href} className='hover:underline'>
              {recipe.title}
            </Link>
          </h3>
          {(time || recipe.tags.length > 0) && (
            <p className='flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary'>
              {time && (
                <span className='inline-flex items-center gap-1'>
                  <Clock aria-hidden className='size-4' />
                  {time}
                </span>
              )}
              {recipe.tags.length > 0 && (
                <span>{recipe.tags.slice(0, 3).join(' · ')}</span>
              )}
            </p>
          )}
          {sides.length > 0 && (
            <div className='mt-1'>
              <p className='text-[10px] font-semibold tracking-widest text-text-secondary uppercase'>
                With
              </p>
              <ul className='mt-1 flex flex-col gap-1'>
                {sides.map(side => (
                  <li key={side.id}>
                    <Link
                      href={`/recipes/${side.recipe.id}`}
                      className='font-medium text-text-primary hover:underline'
                    >
                      {side.recipe.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className='mt-auto flex flex-wrap gap-2 pt-3'>
            <Link href={href} className={buttonStyles({ className: 'gap-2' })}>
              <BookOpen aria-hidden className='size-4' />
              View recipe
            </Link>
            <Button
              variant='secondary'
              icon={Check}
              loading={cooking}
              data-cook={mealKey(group)}
              aria-label={`Mark cooked: ${when}`}
              onClick={() => onCook(group)}
            >
              Mark cooked
            </Button>
            <Button
              variant='ghost'
              icon={Plus}
              aria-label={`Add a dish to ${when}`}
              onClick={() => onAddDish(group)}
            >
              Add a dish
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

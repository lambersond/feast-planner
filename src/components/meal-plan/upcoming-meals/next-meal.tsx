import { useId } from 'react'
import { BookOpen, Check, Clock, Plus } from 'lucide-react'
import Link from 'next/link'
import { mealKey } from '../utils/meals'
import { Sides } from './sides'
import { Button, buttonStyles } from '@/components/common'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { dishHref, mealPageHref } from '@/utils/meal-page'
import { mealWhen } from '@/utils/meal-schedule'
import type { NextMealProps } from './types'

/**
 * The next meal, front and centre, or one after it swiped to, with any other
 * recipes for it. Each dish links to the meal's page on it, or with one
 * dish, to its recipe, and so does View meal, or View recipe.
 */
export function NextMeal({
  group,
  isNext,
  scope,
  now,
  cooking,
  onCook,
  onAddDish,
}: Readonly<NextMealProps>) {
  const headingId = useId()
  const [main, ...sides] = group.meals
  const { recipe } = main
  const time = formatMinutes(totalMinutes(recipe))
  const link = { scope, from: 'plan' } as const
  const href = dishHref(main, group.meals.length, link)
  const view =
    sides.length > 0
      ? { href: mealPageHref(group, link), label: 'View meal' }
      : { href, label: 'View recipe' }
  const when = mealWhen(group, now)

  return (
    <section
      aria-labelledby={headingId}
      className='grid overflow-hidden rounded-3xl border border-border-light bg-card shadow-card sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
    >
      <div className='relative grid h-37 place-items-center bg-tertiary text-text-tertiary sm:h-auto sm:min-h-80'>
        <RecipePicture
          src={recipe.imageUrl}
          preload
          sizes='(min-width: 1152px) 460px, (min-width: 640px) 40vw, 100vw'
          iconClassName='size-14 sm:size-20'
        />
      </div>
      <div className='flex flex-col gap-2 p-5 sm:gap-3 sm:px-10 sm:py-9'>
        <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
          <h2
            id={headingId}
            className='rounded-full bg-primary px-3 py-0.5 text-sm font-bold text-on-primary'
          >
            {isNext ? 'Up next' : 'Later'}
          </h2>
          <p className='font-semibold text-text-secondary'>{when}</p>
        </div>
        <h3 className='font-display text-3xl leading-tight text-balance text-text-primary sm:text-5xl sm:leading-[1.05]'>
          <Link href={href} className='hover:underline'>
            {recipe.title}
          </Link>
        </h3>
        <Sides
          sides={sides}
          link={link}
          className='text-text-secondary sm:text-lg'
        />
        {(time || recipe.tags.length > 0) && (
          <div className='flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-text-secondary'>
            {time && (
              <span className='inline-flex items-center gap-1.5'>
                <Clock aria-hidden className='size-4' />
                {time}
              </span>
            )}
            {recipe.tags.length > 0 && (
              <ul aria-label='Tags' className='flex flex-wrap gap-1.5'>
                {recipe.tags.slice(0, 3).map(tag => (
                  <li
                    key={tag}
                    className='rounded-full bg-tertiary px-2.5 py-0.5 text-xs'
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {/* Side by side on phones, with Add a dish below */}
        <div className='mt-auto grid grid-cols-2 gap-2 pt-3 sm:flex sm:flex-wrap sm:gap-2.5 sm:pt-5'>
          <Link href={view.href} className={buttonStyles({ size: 'lg' })}>
            <BookOpen aria-hidden className='size-5' />
            {view.label}
          </Link>
          <Button
            variant='secondary'
            size='lg'
            icon={Check}
            loading={cooking}
            data-cook={mealKey(group)}
            aria-label={`Mark cooked: ${when}`}
            onClick={() => onCook(group, 'card')}
          >
            Mark cooked
          </Button>
          <Button
            variant='ghost'
            size='lg'
            icon={Plus}
            aria-label={`Add a dish to ${when}`}
            onClick={() => onAddDish(group)}
            className='col-span-2 justify-self-center'
          >
            Add a dish
          </Button>
        </div>
      </div>
    </section>
  )
}

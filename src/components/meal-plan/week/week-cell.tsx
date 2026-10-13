import { useId } from 'react'
import clsx from 'clsx'
import { Check, Plus } from 'lucide-react'
import Link from 'next/link'
import {
  isMealOver,
  type MealTime,
  mealWhen,
  SLOT_LABELS,
} from '@/utils/meal-schedule'
import type { UpcomingMeal } from '@/hooks/use-planned-meals'

/**
 * Whether a meal can take another dish: it isn't over, and nothing for it
 * has been cooked.
 */
export function isOpen(time: MealTime, dishes: UpcomingMeal[], now: Date) {
  return !isMealOver(time, now) && !dishes.some(dish => dish.cookedOn)
}

type WeekCellProps = {
  time: MealTime
  dishes: UpcomingMeal[]
  now: Date
  /** Whether it's the next meal on the plan. */
  isNext: boolean
  onAddDish: (time: MealTime) => void
  /**
   * `grid` for a cell of the week's grid, under its day and beside its meal.
   * `day` for a meal in a list of a day's meals, with its name.
   */
  variant: 'grid' | 'day'
}

function Dishes({
  dishes,
  open,
  variant,
}: Readonly<Pick<WeekCellProps, 'dishes' | 'variant'> & { open: boolean }>) {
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

const upNext = {
  grid: 'self-start rounded-full border border-primary px-2 text-xs leading-5 font-bold text-primary',
  day: 'rounded-full bg-primary px-2 text-xs leading-5.5 font-bold text-on-primary',
}

/**
 * One meal on one day of the week: what's planned and what was cooked. A
 * meal that isn't over and isn't cooked can take a dish: an empty one shows
 * a dashed Add box, a filled one a small Add button.
 */
export function WeekCell({
  time,
  dishes,
  now,
  isNext,
  onAddDish,
  variant,
}: Readonly<WeekCellProps>) {
  const headingId = useId()
  const open = isOpen(time, dishes, now)
  const addLabel = `Add a dish to ${mealWhen(time, now)}`
  const add = () => onAddDish(time)
  const label = SLOT_LABELS[time.slot]

  if (variant === 'grid') {
    return (
      <div className='flex h-full flex-col gap-2'>
        {isNext && <span className={upNext.grid}>Up next</span>}
        {dishes.length > 0 && (
          <Dishes dishes={dishes} open={open} variant={variant} />
        )}
        {open && dishes.length > 0 && (
          <button
            type='button'
            aria-label={addLabel}
            onClick={add}
            className='-ml-1 inline-flex min-h-11 cursor-pointer items-center gap-1 self-start rounded-lg pr-2 pl-1 text-sm font-semibold text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            <Plus aria-hidden className='size-4' />
            Add
          </button>
        )}
        {open && dishes.length === 0 && (
          <button
            type='button'
            aria-label={addLabel}
            onClick={add}
            className='flex min-h-16 w-full flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-border-dark text-sm font-semibold text-text-secondary transition-colors hover:border-primary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          >
            <Plus aria-hidden className='size-4' />
            Add
          </button>
        )}
      </div>
    )
  }

  if (dishes.length === 0) {
    // Nothing planned yet, so the whole meal is a button to add a dish
    return (
      <button
        type='button'
        aria-label={addLabel}
        onClick={add}
        className='flex min-h-16 w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border-[1.5px] border-dashed border-border-dark px-4 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <span className='text-sm font-semibold text-text-secondary'>
          {label}
        </span>
        <span className='inline-flex items-center gap-1.5 font-semibold'>
          <Plus aria-hidden className='size-4' />
          Add a dish
        </span>
      </button>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-1 rounded-2xl bg-card px-4 pt-3.5 pb-2'
    >
      <div className='flex min-h-6 items-center justify-between gap-2'>
        <h3
          id={headingId}
          className='text-sm font-semibold text-text-secondary'
        >
          {label}
        </h3>
        {isNext && <span className={upNext.day}>Up next</span>}
      </div>
      <Dishes dishes={dishes} open={open} variant={variant} />
      {open && (
        <button
          type='button'
          aria-label={addLabel}
          onClick={add}
          className='-ml-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start rounded-lg px-2 font-semibold text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <Plus aria-hidden className='size-4' />
          Add a dish
        </button>
      )}
    </section>
  )
}

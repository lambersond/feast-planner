import { useId } from 'react'
import clsx from 'clsx'
import { Plus } from 'lucide-react'
import { mealKey } from '../utils/meals'
import { Dishes } from './dishes'
import { OverMealMenu } from './over-meal-menu'
import { isOpen } from './utils'
import { mealWhen, SLOT_LABELS } from '@/utils/meal-schedule'
import type { WeekCellProps } from './types'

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
  isNext,
  variant,
  onMoveDish,
  onRemoveDish,
  onMakeMain,
  planOf,
  making,
  ...meal
}: Readonly<WeekCellProps>) {
  const { time, dishes, now, cooking, removing, onAddDish } = meal
  const headingId = useId()
  const open = isOpen(time, dishes, now)
  const addLabel = `Add a dish to ${mealWhen(time, now)}`
  const add = () => onAddDish(time)
  const label = SLOT_LABELS[time.slot]
  // Dimmed while it's being marked cooked, or a dish moved or taken off
  const busy =
    cooking.has(mealKey(time)) || dishes.some(dish => removing.has(dish.id))
  const list = (
    <Dishes
      time={time}
      dishes={dishes}
      open={open}
      variant={variant}
      now={now}
      removing={removing}
      making={making}
      planOf={planOf}
      onMoveDish={onMoveDish}
      onRemoveDish={onRemoveDish}
      onMakeMain={onMakeMain}
    />
  )

  if (variant === 'grid') {
    return (
      <div
        className={clsx(
          'flex h-full flex-col gap-2 transition-opacity',
          busy && 'opacity-60',
        )}
      >
        {isNext && <span className={upNext.grid}>Up next</span>}
        {dishes.length > 0 && list}
        <OverMealMenu {...meal} className='-my-1 -ml-3 self-start' />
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
      className={clsx(
        'flex flex-col gap-1 rounded-2xl bg-card px-4 pt-3.5 pb-2 transition-opacity',
        busy && 'opacity-60',
      )}
    >
      <div className='flex min-h-6 items-center justify-between gap-2'>
        <h3
          id={headingId}
          className='text-sm font-semibold text-text-secondary'
        >
          {label}
        </h3>
        {isNext && <span className={upNext.day}>Up next</span>}
        {/* Beside the meal's name, without making its row taller */}
        <OverMealMenu {...meal} className='-my-2.5 -mr-2.5' />
      </div>
      {list}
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

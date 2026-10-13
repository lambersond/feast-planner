import { useId } from 'react'
import { CookingPot, RefreshCw, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Button, Select } from '@/components/common'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { formatMinutes, totalMinutes } from '@/utils/format-minutes'
import { dayLabel, type MealTime, SLOT_LABELS } from '@/utils/meal-schedule'
import type { PickedMeal } from '@/hooks/use-meal-plan'

type MealRowProps = {
  meal: PickedMeal
  /** The days it can move to. */
  days: string[]
  now: Date
  /** Other recipes planned for the same meal, which it would join. */
  sharedWith: string[]
  /** Why it might seem a repeat, such as when it was last had. */
  note?: string
  canSwap: boolean
  onSwap: VoidFunction
  onRemove: VoidFunction
  onMove: (time: Partial<MealTime>) => void
}

function listOf(titles: string[]) {
  return new Intl.ListFormat('en-US', { type: 'conjunction' }).format(titles)
}

/**
 * One picked meal: when to have it, with ways to move it, swap it for
 * another recipe or drop it, then the recipe itself.
 */
export function MealRow({
  meal,
  days,
  now,
  sharedWith,
  note,
  canSwap,
  onSwap,
  onRemove,
  onMove,
}: Readonly<MealRowProps>) {
  const id = useId()
  const { recipe } = meal
  const time = formatMinutes(totalMinutes(recipe))
  const details = [time, ...recipe.tags.slice(0, 3)].filter(Boolean).join(' · ')

  return (
    // On phones Swap sits beside the recipe, leaving the top line for the
    // day and meal. Larger screens keep every control on the top line.
    <li className='grid grid-cols-[minmax(0,1fr)_6.75rem_2.75rem] items-center gap-x-1.5 gap-y-2.5 rounded-2xl border border-border-light bg-card p-3 shadow-card sm:grid-cols-[12rem_8rem_minmax(0,1fr)_auto_2.75rem] sm:gap-x-2 sm:gap-y-3 sm:p-4'>
      <Select
        name={`${id}-day`}
        aria-label={`Day for ${recipe.title}`}
        size='lg'
        value={meal.date}
        onChange={event => onMove({ date: event.target.value })}
        containerClassName='col-start-1 row-start-1'
      >
        {days.map(day => (
          <option key={day} value={day}>
            {dayLabel(day, now)}
          </option>
        ))}
      </Select>
      <Select
        name={`${id}-slot`}
        aria-label={`Meal for ${recipe.title}`}
        size='lg'
        value={meal.slot}
        onChange={event => onMove({ slot: event.target.value as MealSlot })}
        containerClassName='col-start-2 row-start-1'
      >
        {MEAL_SLOTS.map(slot => (
          <option key={slot} value={slot}>
            {SLOT_LABELS[slot]}
          </option>
        ))}
      </Select>
      {/* Just the icon on phones, where the row has no room for the word */}
      <Button
        variant='secondary'
        icon={RefreshCw}
        aria-label={`Swap ${recipe.title} for another recipe`}
        disabled={!canSwap}
        onClick={onSwap}
        className='col-start-3 row-start-2 max-sm:w-11 max-sm:px-0 sm:col-start-4 sm:row-start-1'
      >
        <span className='max-sm:sr-only'>Swap</span>
      </Button>
      <button
        type='button'
        aria-label={`Remove ${recipe.title}`}
        onClick={onRemove}
        className='col-start-3 row-start-1 grid size-11 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary sm:col-start-5'
      >
        <X aria-hidden className='size-5' />
      </button>
      <div className='col-span-2 col-start-1 row-start-2 flex items-start gap-3 sm:col-span-5 sm:gap-4'>
        <div className='relative grid size-13 shrink-0 place-items-center overflow-hidden rounded-xl bg-tertiary text-text-tertiary sm:size-16'>
          {recipe.imageUrl ? (
            <Image
              src={recipe.imageUrl}
              alt=''
              fill
              sizes='64px'
              className='object-cover'
            />
          ) : (
            <CookingPot className='size-6' />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <Link
            href={`/recipes/${recipe.id}`}
            className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline sm:text-xl'
          >
            {recipe.title}
          </Link>
          {details && (
            <p className='mt-0.5 truncate text-sm text-text-secondary'>
              {details}
            </p>
          )}
          {note && <p className='mt-1 text-sm text-primary'>{note}</p>}
          {sharedWith.length > 0 && (
            <p className='mt-1 text-sm text-primary'>
              Also planned for this meal: {listOf(sharedWith)}
            </p>
          )}
        </div>
      </div>
    </li>
  )
}

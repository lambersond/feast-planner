import { useId } from 'react'
import { RefreshCw, X } from 'lucide-react'
import Link from 'next/link'
import { Button, Select } from '@/components/common'
import { AddedBy } from '@/components/recipe/added-by'
import { RecipePicture } from '@/components/recipe/recipe-picture'
import { detailsOf } from '@/components/recipe/utils/recipe-details-line'
import { MEAL_SLOTS, type MealSlot } from '@/constants'
import { listOf } from '@/utils/list-of'
import { dayLabel, SLOT_LABELS } from '@/utils/meal-schedule'
import type { MealRowProps } from './types'

/**
 * One picked meal: when to have it, with ways to move it, swap it for
 * another recipe or drop it, then the recipe itself, with what the pantry
 * has of it when given, which wraps rather than being cut off.
 */
export function MealRow({
  meal,
  days,
  now,
  sharedWith,
  pantryNote,
  note,
  canSwap,
  onSwap,
  onRemove,
  onMove,
}: Readonly<MealRowProps>) {
  const id = useId()
  const { recipe } = meal
  const details = detailsOf(recipe)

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
          <RecipePicture
            src={recipe.imageUrl}
            sizes='64px'
            iconClassName='size-6'
          />
        </div>
        <div className='min-w-0 flex-1'>
          <Link
            href={`/recipes/${recipe.id}`}
            className='line-clamp-2 font-display text-lg leading-snug text-text-primary hover:underline sm:text-xl'
          >
            {recipe.title}
          </Link>
          <AddedBy addedBy={recipe.addedBy} />
          {details && (
            <p className='mt-0.5 truncate text-sm text-text-secondary'>
              {details}
            </p>
          )}
          {pantryNote && (
            <p className='mt-1 text-sm font-medium text-text-primary'>
              {pantryNote}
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

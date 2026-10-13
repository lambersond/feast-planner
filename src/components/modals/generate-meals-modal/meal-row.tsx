import { useId } from 'react'
import { CookingPot, RefreshCw, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Select } from '@/components/common'
import { IconButton } from '@/components/common/button'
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
  onNavigate: VoidFunction
}

function listOf(titles: string[]) {
  return new Intl.ListFormat('en-US', { type: 'conjunction' }).format(titles)
}

/**
 * One picked meal and when to have it, with ways to move it, swap it for
 * another recipe or drop it.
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
  onNavigate,
}: Readonly<MealRowProps>) {
  const id = useId()
  const { recipe } = meal
  const time = formatMinutes(totalMinutes(recipe))
  const details = [time, ...recipe.tags.slice(0, 3)].filter(Boolean).join(' · ')

  return (
    <li className='flex flex-col gap-2 rounded-xl border border-border-light bg-card p-2 shadow-card'>
      <div className='flex items-center gap-3'>
        <div className='relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-tertiary text-text-tertiary'>
          {recipe.imageUrl ? (
            <Image
              src={recipe.imageUrl}
              alt=''
              fill
              sizes='56px'
              className='object-cover'
            />
          ) : (
            <CookingPot className='size-6' />
          )}
        </div>
        <div className='min-w-0 flex-1'>
          <Link
            href={`/recipes/${recipe.id}`}
            onClick={onNavigate}
            className='line-clamp-2 font-display text-text-primary hover:underline'
          >
            {recipe.title}
          </Link>
          {details && (
            <p className='mt-0.5 truncate text-xs text-text-secondary'>
              {details}
            </p>
          )}
        </div>
        <IconButton
          icon={RefreshCw}
          tooltip='Swap for another recipe'
          label={`Swap ${recipe.title} for another recipe`}
          intent='text-secondary'
          disabled={!canSwap}
          onClick={onSwap}
        />
        <IconButton
          icon={X}
          tooltip='Remove'
          label={`Remove ${recipe.title}`}
          intent='normal'
          onClick={onRemove}
        />
      </div>
      <div className='flex flex-wrap items-center gap-2 sm:pl-17'>
        <Select
          name={`${id}-day`}
          aria-label={`Day for ${recipe.title}`}
          size='sm'
          value={meal.date}
          onChange={event => onMove({ date: event.target.value })}
          containerClassName='min-w-0 flex-1 sm:w-44 sm:flex-none'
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
          size='sm'
          value={meal.slot}
          onChange={event => onMove({ slot: event.target.value as MealSlot })}
          containerClassName='w-32'
        >
          {MEAL_SLOTS.map(slot => (
            <option key={slot} value={slot}>
              {SLOT_LABELS[slot]}
            </option>
          ))}
        </Select>
        {sharedWith.length > 0 && (
          <p className='w-full text-xs text-text-secondary'>
            Also planned for this meal: {listOf(sharedWith)}
          </p>
        )}
        {note && <p className='w-full text-xs text-text-secondary'>{note}</p>}
      </div>
    </li>
  )
}

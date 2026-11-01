import { CalendarCheck } from 'lucide-react'
import { Button } from '@/components/common'
import { mealCount } from '@/utils/meal-schedule'
import type { PicksBarProps } from './types'

/**
 * The bar at the bottom of the screen that adds the picks to the plan, or
 * clears them, saying how many there are and when they're for.
 */
export function PicksBar({
  count,
  range,
  saving,
  onClear,
  onAdd,
}: Readonly<PicksBarProps>) {
  return (
    <div
      role='region'
      aria-label='Picked meals'
      className='fixed inset-x-0 bottom-0 z-30 border-t border-border-light bg-appbar/95 backdrop-blur-sm'
    >
      <div className='mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8'>
        {/* Phones show the count and dates above, under Your meals */}
        <p aria-live='polite' className='flex flex-col max-sm:sr-only'>
          <span className='font-semibold'>{`${mealCount(count)} picked`}</span>
          <span className='text-sm text-text-secondary'>{range}</span>
        </p>
        <div className='flex flex-1 gap-2 sm:flex-none'>
          <Button
            variant='secondary'
            size='lg'
            disabled={saving}
            onClick={onClear}
          >
            Clear
          </Button>
          <Button
            size='lg'
            icon={CalendarCheck}
            loading={saving}
            onClick={onAdd}
            className='flex-1 sm:flex-none'
          >
            {`Add ${mealCount(count)} to plan`}
          </Button>
        </div>
      </div>
    </div>
  )
}

import { useId } from 'react'
import { CalendarPlus } from 'lucide-react'
import Link from 'next/link'
import { MealDay } from './meal-day'
import { buttonStyles } from '@/components/common'
import type { ComingUpProps } from './types'

/**
 * The plan from today on, day by day, as an agenda: what's coming up, or
 * what was earlier today once that's all that's left.
 */
export function ComingUp({
  days,
  next,
  onlyEarlier,
  listRef,
  ...actions
}: Readonly<ComingUpProps>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 id={headingId} className='font-display text-2xl sm:text-3xl'>
          {onlyEarlier ? 'Earlier today' : 'Coming up'}
        </h2>
        {!onlyEarlier && (
          <Link
            href='/plan'
            className={buttonStyles({ variant: 'ghost', size: 'sm' })}
          >
            <CalendarPlus aria-hidden className='size-4' />
            Plan more
          </Link>
        )}
      </div>
      <ol ref={listRef} className='border-t border-border-light'>
        {days.map(day => (
          <MealDay
            {...actions}
            key={day.date}
            day={day}
            next={next?.date === day.date ? next : undefined}
          />
        ))}
      </ol>
    </section>
  )
}

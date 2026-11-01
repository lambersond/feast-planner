import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/common'
import { addDays, shortDate } from '@/utils/meal-schedule'
import type { WeekNavProps } from './types'

const arrow =
  'grid size-11 place-items-center rounded-xl text-text-primary transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary'

/** The week's days, with links to the weeks either side and back to this one. */
export function WeekNav({ start, end, thisWeek }: Readonly<WeekNavProps>) {
  return (
    <nav aria-label='Weeks' className='-ml-3 flex items-center gap-1'>
      <Link
        href={`/week?start=${addDays(start, -7)}`}
        aria-label='Last week'
        className={arrow}
      >
        <ChevronLeft aria-hidden className='size-5' />
      </Link>
      <span className='px-1 font-semibold'>
        {`${shortDate(start)} to ${shortDate(end)}`}
      </span>
      <Link
        href={`/week?start=${addDays(start, 7)}`}
        aria-label='Next week'
        className={arrow}
      >
        <ChevronRight aria-hidden className='size-5' />
      </Link>
      {!thisWeek && (
        <Link
          href='/week'
          className={buttonStyles({ variant: 'ghost', size: 'sm' })}
        >
          This week
        </Link>
      )}
    </nav>
  )
}

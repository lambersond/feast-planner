import { useId } from 'react'
import { CircleAlert } from 'lucide-react'
import { USED_UP_NAME } from './constants'
import { DatesLine } from './dates'
import { PantryRowMenu } from './pantry-row-menu'
import { Button } from '@/components/common'
import type { PantryListProps } from './types'

// The pantry's things, as they're given, each with one date under its
// name, Used up to take it out, and a menu to edit its dates or say it's
// always here. What's always here says so, and what the Check these card
// asks about is marked to check, in words as well as with the icon. Used
// up is named so where focus goes after one's taken out can find the next.
export function PantryList({
  items,
  today,
  listRef,
  onUsedUp,
  onAlways,
  onDates,
}: Readonly<PantryListProps>) {
  const headingId = useId()

  return (
    <div className='flex flex-col gap-2'>
      <h2 id={headingId} className='font-semibold'>
        {`In your pantry (${items.length})`}
      </h2>
      <ul
        ref={listRef}
        aria-labelledby={headingId}
        className='divide-y divide-border-light rounded-2xl bg-card px-3.5 sm:px-4'
      >
        {items.map(item => (
          <li key={item.id} className='flex min-h-14 items-center gap-2 py-1.5'>
            <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
              {/* Names people add can be long without a space */}
              <span className='flex flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere'>
                <span className='text-[1.0625rem] font-semibold'>
                  {item.name}
                </span>
                {item.always && (
                  <span className='rounded-full bg-tertiary px-2 py-0.5 text-xs font-semibold text-text-secondary'>
                    <span className='sr-only'>, </span>
                    Always have
                  </span>
                )}
                {item.usedIn && (
                  <span className='inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-text-secondary'>
                    <CircleAlert aria-hidden className='size-3.5 shrink-0' />
                    <span className='sr-only'>, </span>
                    Check
                  </span>
                )}
              </span>
              <DatesLine item={item} today={today} />
            </span>
            <Button
              name={USED_UP_NAME}
              variant='secondary'
              aria-label={`Used up: ${item.name}`}
              onClick={() => onUsedUp(item)}
            >
              Used up
            </Button>
            <PantryRowMenu item={item} onAlways={onAlways} onDates={onDates} />
          </li>
        ))}
      </ul>
    </div>
  )
}

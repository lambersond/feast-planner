import { useId } from 'react'
import { USED_UP_NAME } from './constants'
import { Button } from '@/components/common'
import type { PantryListProps } from './types'

// The pantry's things, as they're given, each with Used up to take it out.
// Used up is named so where focus goes after one's taken out can find the
// next.
export function PantryList({
  items,
  listRef,
  onUsedUp,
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
          <li key={item.id} className='flex min-h-14 items-center gap-3 py-1.5'>
            {/* Names people add can be long without a space */}
            <span className='min-w-0 flex-1 text-[1.0625rem] font-semibold wrap-anywhere'>
              {item.name}
            </span>
            <Button
              name={USED_UP_NAME}
              variant='secondary'
              aria-label={`Used up: ${item.name}`}
              onClick={() => onUsedUp(item)}
            >
              Used up
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

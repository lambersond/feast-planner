import { useId } from 'react'
import { CircleAlert } from 'lucide-react'
import { STILL_HAVE_NAME } from './constants'
import { useCheckThese } from './use-check-these'
import { Button } from '@/components/common'
import type { CheckTheseProps } from './types'

/**
 * At the top of the pantry page, what meals used since anyone last said it
 * was here, each with Still have, Used up and Always have, and Still have
 * all to answer every one.
 */
export function CheckThese(props: Readonly<CheckTheseProps>) {
  const headingId = useId()
  const { listRef, rows, allLabel, stillHaveAll } = useCheckThese(props)

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col gap-1 rounded-2xl border border-warning bg-card px-4 pt-4 pb-3.5'
    >
      <h2
        id={headingId}
        className='flex items-center gap-2 text-lg font-semibold'
      >
        <CircleAlert aria-hidden className='size-5 shrink-0 text-warning' />
        Check these
      </h2>
      <p className='mb-1.5 text-text-secondary'>
        Meals since anyone last said you had these used them. Still have them?
      </p>
      <ul ref={listRef}>
        {rows.map(({ item, uses, stillHave, usedUp, always }) => (
          <li
            key={item.id}
            className='flex flex-col gap-2 border-t border-border-light py-3'
          >
            {/* Names people add can be long without a space */}
            <p className='wrap-anywhere'>
              <span className='font-semibold'>{item.name}</span>
              {`: used in ${uses}`}
            </p>
            <div className='flex flex-wrap gap-1.5'>
              <Button
                name={STILL_HAVE_NAME}
                variant='secondary'
                aria-label={`Still have: ${item.name}`}
                onClick={stillHave}
              >
                Still have
              </Button>
              <Button
                variant='secondary'
                aria-label={`Used up: ${item.name}`}
                onClick={usedUp}
              >
                Used up
              </Button>
              <Button
                variant='ghost'
                aria-label={`Always have: ${item.name}`}
                onClick={always}
              >
                Always have
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Button onClick={stillHaveAll} className='self-start'>
        {allLabel}
      </Button>
    </section>
  )
}

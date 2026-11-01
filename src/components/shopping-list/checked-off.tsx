import { useId } from 'react'
import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { ItemList } from './item-list'
import type { CheckedOffProps } from './types'

// What's checked off, under a toggle that tucks it away or shows it
export function CheckedOff({
  items,
  open,
  onToggleOpen,
  toggleRef,
  ...actions
}: Readonly<CheckedOffProps>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-2'>
      <h2 id={headingId}>
        <button
          ref={toggleRef}
          type='button'
          aria-expanded={open}
          onClick={onToggleOpen}
          className='inline-flex items-center gap-1 rounded-md text-sm font-semibold text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <ChevronRight
            aria-hidden
            className={clsx('size-4 transition-transform', open && 'rotate-90')}
          />
          {`Checked off (${items.length})`}
        </button>
      </h2>
      {open && <ItemList items={items} {...actions} />}
    </section>
  )
}

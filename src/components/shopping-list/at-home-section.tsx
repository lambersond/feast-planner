import { useId } from 'react'
import { House } from 'lucide-react'
import { AtHomeRow } from './at-home-row'
import { AT_HOME_ID } from './constants'
import type { AtHomeSectionProps } from './types'

// What the lists leave off as the pantry has it, always in sight so it can
// be checked, with Buy it on each, and Still have on what meals used. The
// header's Check them comes here, clear of the page's sticky bar, and
// focus with it.
export function AtHomeSection({
  rows,
  today,
  onBuyIt,
  onStillHave,
}: Readonly<AtHomeSectionProps>) {
  const headingId = useId()

  return (
    <section
      id={AT_HOME_ID}
      tabIndex={-1}
      aria-labelledby={headingId}
      className='flex scroll-mt-20 flex-col gap-2 outline-none'
    >
      <div className='flex flex-col gap-1'>
        <h2 id={headingId} className='flex items-center gap-2 font-semibold'>
          <House aria-hidden className='size-4 shrink-0 text-text-secondary' />
          {`At home (${rows.length})`}
        </h2>
        <p className='text-sm text-text-secondary'>
          In your pantry, so not on To buy. Out of something, or short? Tap Buy
          it.
        </p>
      </div>
      <ul className='divide-y divide-border-light rounded-2xl border border-dashed border-border-dark px-3.5 sm:px-4'>
        {rows.map(row => (
          <AtHomeRow
            key={row.key}
            row={row}
            today={today}
            onBuyIt={onBuyIt}
            onStillHave={onStillHave}
          />
        ))}
      </ul>
    </section>
  )
}

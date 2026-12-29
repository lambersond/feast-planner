import { useId } from 'react'
import { Clock } from 'lucide-react'
import { SoonRow } from './soon-row'
import { usePlanIt } from './use-plan-it'
import type { SoonCardProps } from './types'

/**
 * Use soon, under Check these: each thing soon to expire, the soonest
 * first, with a couple of the recipes suggested that use it, each with
 * Plan it, and how many more use it but need too many things.
 */
export function SoonCard({ rows, onSay }: Readonly<SoonCardProps>) {
  const headingId = useId()
  const planIt = usePlanIt(onSay)

  return (
    <section
      aria-labelledby={headingId}
      className='flex flex-col rounded-2xl bg-card px-4 pt-4 pb-1'
    >
      <h2
        id={headingId}
        className='flex items-center gap-2 text-lg font-semibold'
      >
        <Clock aria-hidden className='size-5 shrink-0 text-warning' />
        Use soon
      </h2>
      <ul className='mt-2'>
        {rows.map(row => (
          <SoonRow key={row.item.id} row={row} onPlan={planIt} />
        ))}
      </ul>
    </section>
  )
}

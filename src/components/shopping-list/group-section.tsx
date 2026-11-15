import { useId } from 'react'
import { LIST_STYLES } from './constants'
import { ItemRow } from './item-row'
import type { GroupSectionProps } from './types'

// One meal or dish, and what it needs. What's checked off stays in place.
export function GroupSection({
  group,
  ...actions
}: Readonly<GroupSectionProps>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-1.5'>
      <div>
        <h2 id={headingId} className='font-display text-xl leading-snug'>
          {group.title}
        </h2>
        {group.detail && (
          <p className='text-sm text-text-secondary'>{group.detail}</p>
        )}
      </div>
      <ul className={LIST_STYLES}>
        {group.rows.map(row => (
          <ItemRow
            key={`${row.item.scope} ${row.item.id}`}
            item={row.item}
            amount={row.amount}
            note={row.note}
            {...actions}
          />
        ))}
      </ul>
    </section>
  )
}

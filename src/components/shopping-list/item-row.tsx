import { useId } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { addedTitle } from './groups'
import { JustYouTag } from './just-you-tag'
import { lineId } from './utils'
import { WaitingTag } from './waiting-tag'
import { formatAmount } from '@/utils/format-amount'
import type { ItemRowProps } from './types'

// One row for each thing to buy, with the recipes that need it underneath,
// or, for what people added themselves, what's said of what's added to its
// list. In a group, the amount and note are the group's. A line of the
// person's own list, beside the household's, says so. What people added
// themselves can be removed. A line whose change is waiting to sync says
// so; one added offline can't be checked off or removed until it has.
export function ItemRow({
  item,
  amount = item.amount,
  note,
  onToggle,
  onRemove,
}: Readonly<ItemRowProps>) {
  const added = addedTitle(item.scope)
  const recipes = note ?? (item.custom ? added : item.recipes.join(', '))
  // As amounts are shown on a recipe's page: "1½ cups" for "1 1/2 cups"
  const shownAmount = formatAmount(amount)
  // Which one, when the household's list and the person's own both have it
  const removeLabel = `Remove ${item.name}${item.own ? ', just you' : ''}`
  const markId = useId()
  // Why it can't be checked off or removed yet, read with the button
  const whyNot = item.adding ? markId : undefined

  return (
    <li className='flex items-center gap-2'>
      <label className='flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-1.5'>
        {/* Its value says which line it is, for focus to find it */}
        <input
          type='checkbox'
          value={lineId(item)}
          checked={item.checked}
          disabled={item.adding}
          onChange={() => onToggle(item)}
          className='size-5.5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50'
        />
        {/* Names people add can be long without a space, as a link is */}
        <span className='flex min-w-0 flex-1 flex-col leading-snug wrap-anywhere'>
          <span
            className={clsx(
              'text-[1.0625rem]',
              item.checked && 'text-text-secondary line-through',
            )}
          >
            <span className='font-semibold'>{item.name}</span>
            {shownAmount && (
              <span className='text-text-secondary'>{`, ${shownAmount}`}</span>
            )}
            {item.own && <JustYouTag />}
            {item.waiting && <WaitingTag id={markId} />}
          </span>
          {recipes && (
            <span className='text-[0.8125rem] text-text-tertiary'>
              {recipes}
            </span>
          )}
        </span>
      </label>
      {/* Beside the label, so removing it doesn't check it off */}
      {item.custom && (
        <button
          type='button'
          aria-label={removeLabel}
          aria-describedby={whyNot}
          disabled={item.adding}
          onClick={event => onRemove(item, event.currentTarget)}
          className='-mr-1.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent'
        >
          <X aria-hidden className='size-5' />
        </button>
      )}
    </li>
  )
}

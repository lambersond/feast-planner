import clsx from 'clsx'
import { X } from 'lucide-react'
import { formatAmount } from '@/utils/format-amount'
import type { ItemRowProps } from './types'

// One row for each thing to buy, with the recipes that need it underneath,
// or, for what people added themselves, `added`. In a group, the amount and
// note are the group's. What people added themselves can be removed.
export function ItemRow({
  item,
  amount = item.amount,
  note,
  added,
  onToggle,
  onRemove,
}: Readonly<ItemRowProps>) {
  const recipes = note ?? (item.custom ? added : item.recipes.join(', '))
  // As amounts are shown on a recipe's page: "1½ cups" for "1 1/2 cups"
  const shownAmount = formatAmount(amount)

  return (
    <li className='flex items-center gap-2'>
      <label className='flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-1.5'>
        <input
          type='checkbox'
          checked={item.checked}
          onChange={() => onToggle(item)}
          className='size-5.5 shrink-0 cursor-pointer accent-primary'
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
          aria-label={`Remove ${item.name}`}
          onClick={event => onRemove(item, event.currentTarget)}
          className='-mr-1.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-primary'
        >
          <X aria-hidden className='size-5' />
        </button>
      )}
    </li>
  )
}

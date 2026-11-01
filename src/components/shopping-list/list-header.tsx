import { Check, Copy } from 'lucide-react'
import { ListProgress } from './list-progress'
import { mealsFor } from './utils'
import { Button } from '@/components/common'
import { planOwner } from '@/components/plan-scope'
import type { ListHeaderProps } from './types'

// The list's title, whose it is and what it's for, and how much of it is
// checked off
export function ListHeader({
  plan,
  list,
  now,
  view,
  copied,
  onCopy,
}: Readonly<ListHeaderProps>) {
  const planned = list && list.meals > 0
  const listed = list && list.items.length > 0

  return (
    <header className='flex flex-col gap-2'>
      {/* Copy list stays beside the title, even on a phone */}
      <div className='flex items-start justify-between gap-3'>
        <h1 className='font-display text-3xl'>Shopping list</h1>
        {view.toBuy.length > 0 && (
          <Button
            variant='secondary'
            icon={copied ? Check : Copy}
            onClick={onCopy}
            className='shrink-0'
          >
            {copied ? 'Copied' : 'Copy list'}
          </Button>
        )}
      </div>
      {/* A household's name can be long without a space */}
      {plan.household && (
        <p className='text-text-secondary wrap-anywhere'>
          {planOwner(plan.scope, plan.household)}
        </p>
      )}
      {planned && (
        <p className='text-text-secondary'>
          {mealsFor(list, now, Boolean(plan.household))}
        </p>
      )}
      {listed && (
        <ListProgress done={view.done.length} total={list.items.length} />
      )}
    </header>
  )
}

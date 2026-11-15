import { Check, Copy } from 'lucide-react'
import { ListProgress } from './list-progress'
import { Button } from '@/components/common'
import type { ListHeaderProps } from './types'

// The list's title, whose it is and what it's for, and how much of it is
// checked off
export function ListHeader({
  heading,
  view,
  copied,
  onCopy,
}: Readonly<ListHeaderProps>) {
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
      {heading.owner && (
        <p className='text-text-secondary wrap-anywhere'>{heading.owner}</p>
      )}
      {heading.meals && <p className='text-text-secondary'>{heading.meals}</p>}
      {view.total > 0 && (
        <ListProgress done={view.done.length} total={view.total} />
      )}
    </header>
  )
}

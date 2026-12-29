import { Check, Copy } from 'lucide-react'
import { AT_HOME_ID } from './constants'
import { ListProgress } from './list-progress'
import { leftOffText } from './utils'
import { Button } from '@/components/common'
import { PantryLink } from '@/components/pantry-link/pantry-link'
import type { ListHeaderProps } from './types'

// The list's title, whose it is and what it's for, how much of it is
// checked off, the way to the pantry, and how much the pantry leaves off,
// with a way to the section that has it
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
      <PantryLink />
      {view.atHome.length > 0 && (
        <p className='flex flex-wrap items-center gap-x-1.5 text-sm text-text-secondary'>
          {leftOffText(view.atHome.length)}
          <a
            href={`#${AT_HOME_ID}`}
            className='inline-flex min-h-11 items-center rounded-md font-semibold text-text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary'
          >
            Check them
          </a>
        </p>
      )}
    </header>
  )
}

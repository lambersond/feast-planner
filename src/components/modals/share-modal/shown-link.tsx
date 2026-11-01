import { useId } from 'react'
import { Copy, Link2Off, Share2 } from 'lucide-react'
import { dayOf } from './utils'
import { Alert, Button } from '@/components/common'
import type { ShownLinkProps } from './types'

const COPIED: Record<NonNullable<ShownLinkProps['copied']>, string> = {
  copied: 'Link copied.',
  failed: 'Your browser didn’t let Feast Planner copy the link.',
}

/**
 * The person's link, to copy, hand to an app or stop, with when it stops
 * working.
 */
export function ShownLink({
  url,
  expiresAt,
  copied,
  canShareOut,
  stopping,
  problem,
  onCopy,
  onShare,
  onStop,
}: Readonly<ShownLinkProps>) {
  const id = useId()

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-col gap-1'>
        <label
          htmlFor={id}
          className='text-sm font-semibold text-text-secondary'
        >
          Link
        </label>
        <input
          id={id}
          readOnly
          value={url}
          onFocus={event => event.currentTarget.select()}
          className='w-full rounded-md border border-border-light bg-paper px-3 py-2 text-sm text-text-primary outline-none focus:border-primary'
        />
      </div>
      <p className='text-sm text-text-secondary'>
        {`It works until ${dayOf(expiresAt)}, and gives the recipe as it was when the link was made.`}
      </p>
      <div className='flex flex-wrap gap-2'>
        <Button icon={Copy} onClick={onCopy}>
          Copy link
        </Button>
        {canShareOut && (
          <Button variant='secondary' icon={Share2} onClick={onShare}>
            Share…
          </Button>
        )}
        <Button
          variant='danger-ghost'
          icon={Link2Off}
          loading={stopping}
          onClick={onStop}
        >
          Stop sharing
        </Button>
      </div>
      <p
        aria-live='polite'
        className='text-sm text-text-secondary empty:sr-only'
      >
        {copied && COPIED[copied]}
      </p>
      {problem && <Alert tone='error'>{problem}</Alert>}
    </div>
  )
}

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { SignInToAdd } from '../sign-in-to-add'
import { AddCopyButton } from './add-copy-button'
import { StopLinkButton } from './stop-link-button'
import { buttonStyles } from '@/components/common/button'
import type { SharePanelProps } from './types'

const NOTE = 'font-semibold text-text-secondary'

/**
 * What the person who opened a share link can do with its recipe: sign in
 * to add it, add it, open the copy they added, or, for whoever shared it,
 * stop sharing it.
 */
export function SharePanel({ viewer, token }: Readonly<SharePanelProps>) {
  switch (viewer.is) {
    case 'signed-out': {
      return <SignInToAdd />
    }
    case 'new': {
      return <AddCopyButton token={token} />
    }
    case 'added': {
      return (
        <div className='flex flex-wrap items-center gap-3'>
          <p className={NOTE}>You added this recipe.</p>
          <Link
            href={`/recipes/${viewer.copyId}`}
            className={buttonStyles({ variant: 'secondary', size: 'md' })}
          >
            Open your copy
            <ChevronRight aria-hidden className='size-4' />
          </Link>
        </div>
      )
    }
    case 'sharer': {
      return (
        <div className='flex flex-col gap-3'>
          <p className={NOTE}>You shared this link.</p>
          <StopLinkButton token={token} />
        </div>
      )
    }
  }
}

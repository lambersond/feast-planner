'use client'

import { Bell } from 'lucide-react'
import { NotificationPanel } from './notification-panel'
import { badgeText, bellLabel, newCount, stateIn } from './utils'
import { Popover } from '@/components/common'
// Not the household page, which every page would load with the app bar
import { useHouseholdState } from '@/hooks/household-state'

/**
 * A bell beside the account button, with a badge counting invitations to the
 * person and notices about the household's plan they haven't seen, that
 * opens them: invitations to accept or decline, and notices to the week
 * they're about.
 */
export default function Notifications() {
  const loaded = useHouseholdState()
  const count = newCount(stateIn(loaded))

  return (
    <Popover
      asChild
      placement='bottom-end'
      content={<NotificationPanel loaded={loaded} />}
    >
      <button
        type='button'
        aria-label={bellLabel(count)}
        className='relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-text-secondary transition-colors hover:bg-hover hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      >
        <Bell aria-hidden className='size-5' />
        {count > 0 && (
          <span
            aria-hidden
            className='absolute top-0.5 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] leading-none font-bold text-on-primary ring-2 ring-appbar'
          >
            {badgeText(count)}
          </span>
        )}
      </button>
    </Popover>
  )
}

'use client'

import { useEffect, useId, useRef } from 'react'
import { Bell } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Alert, CircularLoader, Popover, usePopover } from '@/components/common'
// Not the household page, which every page would load with the app bar
import {
  type LoadedHousehold,
  useHouseholdState,
} from '@/components/household/household-state'
import { InvitationList } from '@/components/household/invitation-list'

// Such as "Notifications, 2 new", as the badge on the bell isn't read out
const bellLabel = (count: number) =>
  count > 0 ? `Notifications, ${count} new` : 'Notifications'

// The badge has room for one digit, or "9+"
const badgeText = (count: number) => (count > 9 ? '9+' : String(count))

const NOT_LOADED =
  'Notifications couldn’t be loaded. Refresh the page to try again.'

const invitationsIn = (loaded: LoadedHousehold) =>
  loaded.status === 'ready' ? loaded.state.invitations : []

function NotificationPanel({ loaded }: Readonly<{ loaded: LoadedHousehold }>) {
  const router = useRouter()
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const { setOpen, setLabelId } = usePopover()
  const invitations = invitationsIn(loaded)

  // The popover is named by its heading
  useEffect(() => {
    setLabelId(headingId)
    return () => setLabelId(undefined)
  }, [headingId, setLabelId])

  // Joining is seen on the household page, with who else is in it
  const accepted = () => {
    setOpen(false)
    router.push('/household')
  }

  return (
    <div className='flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-2xl border border-border-light bg-paper p-4 shadow-md'>
      <h2
        id={headingId}
        ref={heading}
        tabIndex={-1}
        className='font-semibold outline-none'
      >
        Notifications
      </h2>
      {loaded.status === 'loading' && <CircularLoader size='sm' />}
      {loaded.status === 'error' && <Alert tone='error'>{NOT_LOADED}</Alert>}
      {invitations.length === 0 && (
        <div className='flex flex-col items-start gap-1'>
          {/* Said only once it's known */}
          {loaded.status === 'ready' && (
            <p className='text-text-secondary'>No notifications</p>
          )}
          <Link
            href='/household'
            onClick={() => setOpen(false)}
            className='rounded-md font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary'
          >
            Household
          </Link>
        </div>
      )}
      <InvitationList
        invitations={invitations}
        onAccepted={accepted}
        emptyFocus={heading}
        compact
      />
    </div>
  )
}

/**
 * A bell beside the account button, with a badge counting invitations to the
 * person, that opens them to accept or decline.
 */
export default function Notifications() {
  const loaded = useHouseholdState()
  const count = invitationsIn(loaded).length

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

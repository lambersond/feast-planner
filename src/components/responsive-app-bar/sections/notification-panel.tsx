import { useEffect, useId, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { NOT_LOADED } from './constants'
import { NoticeList } from './notice-list'
import { useSeenOnOpen } from './use-seen-on-open'
import { stateIn } from './utils'
import { Alert, CircularLoader, usePopover } from '@/components/common'
// Not the household page, which every page would load with the app bar
import { InvitationList } from '@/components/household/invitation-list'
import type { LoadedHousehold } from '@/hooks/types'

// The invitations to the person and notices about the household's plan,
// under the bell
export function NotificationPanel({
  loaded,
}: Readonly<{ loaded: LoadedHousehold }>) {
  const router = useRouter()
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const { setOpen, setLabelId } = usePopover()
  const state = stateIn(loaded)
  const invitations = state?.invitations ?? []
  const notices = state?.notices ?? []
  const isNew = useSeenOnOpen(state)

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
    <div className='flex w-80 max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-border-light bg-paper shadow-md'>
      <h2
        id={headingId}
        ref={heading}
        tabIndex={-1}
        className='px-4 pt-4 pb-2.5 font-semibold outline-none'
      >
        Notifications
      </h2>
      {/* Scrolls under the heading when there are many. The invitations'
      place, empty without any, takes no gap. */}
      <div className='flex max-h-[60vh] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-0.5 pb-4 [&>:empty]:hidden'>
        {loaded.status === 'loading' && <CircularLoader size='sm' />}
        {loaded.status === 'error' && <Alert tone='error'>{NOT_LOADED}</Alert>}
        <InvitationList
          invitations={invitations}
          onAccepted={accepted}
          emptyFocus={heading}
          compact
        />
        {notices.length > 0 && (
          <NoticeList
            notices={notices}
            isNew={isNew}
            onOpen={() => setOpen(false)}
          />
        )}
        {invitations.length === 0 && (
          <div className='flex flex-col items-start gap-1'>
            {/* Said only once it's known */}
            {state && notices.length === 0 && (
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
      </div>
    </div>
  )
}

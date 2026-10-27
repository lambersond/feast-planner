'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Alert, CircularLoader, Popover, usePopover } from '@/components/common'
// Not the household page, which every page would load with the app bar
import {
  type LoadedHousehold,
  updateHouseholdState,
  useHouseholdState,
} from '@/components/household/household-state'
import { InvitationList } from '@/components/household/invitation-list'
import { choosePlanFor } from '@/components/plan-scope'
import { useNow } from '@/hooks/use-now'
import { markNoticesSeen } from '@/utils/household-api'
import { noticeWhen, planNoticeText } from '@/utils/plan-notice'
import type { HouseholdState, PlanNoticeView } from '@/schemas/household-schema'

// Such as "Notifications, 2 new", as the badge on the bell isn't read out
const bellLabel = (count: number) =>
  count > 0 ? `Notifications, ${count} new` : 'Notifications'

// The badge has room for one digit, or "9+"
const badgeText = (count: number) => (count > 9 ? '9+' : String(count))

const NOT_LOADED =
  'Notifications couldn’t be loaded. Refresh the page to try again.'

const stateIn = (loaded: LoadedHousehold) =>
  loaded.status === 'ready' ? loaded.state : undefined

// Invitations are new until they're answered, notices until they're seen
const newCount = (state?: HouseholdState) =>
  state
    ? state.invitations.length +
      state.notices.filter(notice => !notice.seen).length
    : 0

// Marks these notices seen in what's loaded, but those added to since `at`,
// or at that moment, as the API does
const markSeen =
  (ids: ReadonlySet<number>, at: string) =>
  (state: HouseholdState): HouseholdState => ({
    ...state,
    notices: state.notices.map(notice =>
      ids.has(notice.id) && Date.parse(notice.updatedAt) < Date.parse(at)
        ? { ...notice, seen: true }
        : notice,
    ),
  })

/**
 * Marks the notices the panel shows new as seen, with one request once it's
 * open with any, then in what's loaded, so the bell's count drops then.
 * Those new when shown keep their dot while it stays open. When it fails,
 * they stay new, to be marked the next time it's opened.
 */
function useSeenOnOpen(state?: HouseholdState) {
  const [shownNew, setShownNew] = useState<ReadonlySet<number>>(new Set())
  const asked = useRef(false)
  const unseen = (state?.notices ?? [])
    .filter(notice => !notice.seen)
    .map(notice => notice.id)
    .join(' ')
  const at = state?.noticesAt

  useEffect(() => {
    if (asked.current || !unseen || !at) return
    asked.current = true
    const ids = new Set(unseen.split(' ').map(Number))
    setShownNew(ids)
    markNoticesSeen([...ids], at).then(
      () => updateHouseholdState(markSeen(ids, at)),
      () => {
        // Still new, so they're marked the next time the panel's opened
      },
    )
  }, [unseen, at])

  return (notice: PlanNoticeView) => !notice.seen || shownNew.has(notice.id)
}

/**
 * What's been planned for the household lately, newest first, each opening
 * the week it's in, on the household's plan.
 */
function NoticeList({
  notices,
  isNew,
  onOpen,
}: Readonly<{
  notices: PlanNoticeView[]
  isNew: (notice: PlanNoticeView) => boolean
  onOpen: VoidFunction
}>) {
  const headingId = useId()
  const now = useNow()

  return (
    <div className='flex flex-col gap-1'>
      <h3 id={headingId} className='text-sm font-semibold text-text-secondary'>
        Meal plan
      </h3>
      <ul aria-labelledby={headingId} className='-mx-2 flex flex-col'>
        {notices.map(notice => {
          const fresh = isNew(notice)
          return (
            <li key={notice.id}>
              <Link
                href={notice.url}
                onClick={() => {
                  // The household's, before the week opens, so it doesn't
                  // load the plan this device showed first
                  choosePlanFor(notice.url)
                  onOpen()
                }}
                className='grid grid-cols-[0.5rem_minmax(0,1fr)] gap-x-2.5 rounded-xl px-2 py-2.5 transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-primary'
              >
                {fresh && (
                  <span
                    aria-hidden
                    data-new
                    className='mt-2 size-2 rounded-full bg-primary'
                  />
                )}
                {/* Dish names can be long without a space */}
                <span className='col-start-2 wrap-anywhere'>
                  {fresh && <span className='sr-only'>New, </span>}
                  {planNoticeText(notice, now)}
                </span>
                <time
                  dateTime={notice.updatedAt}
                  className='col-start-2 text-sm text-text-secondary'
                >
                  {noticeWhen(notice.updatedAt, now)}
                </time>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function NotificationPanel({ loaded }: Readonly<{ loaded: LoadedHousehold }>) {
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

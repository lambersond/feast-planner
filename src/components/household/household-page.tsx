'use client'

import { useEffect, useRef } from 'react'
import { redirect } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { HEADING, HouseholdName } from './household-name'
import { useHouseholdState } from './household-state'
import { InvitationList } from './invitation-list'
import { Invites } from './invites'
import { MakeHousehold } from './make-household'
import { LeaveHousehold, MemberList } from './members'
import { PlanNoticesSetting } from './plan-notices-setting'
import { Alert, LogoLoader } from '@/components/common'
import { PushSettings } from '@/components/push'
import type { HouseholdState } from '@/schemas/household-schema'

const PAGE = 'flex w-full max-w-2xl flex-col gap-6 pt-8'

// Focus goes to the heading when the person joins, makes or leaves a
// household, as the page under it is new
function useFocusOnChange(householdId: number | undefined) {
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(householdId)

  useEffect(() => {
    if (shown.current === householdId) return
    shown.current = householdId
    heading.current?.focus()
  }, [householdId])

  return heading
}

function HouseholdContent({ state }: Readonly<{ state: HouseholdState }>) {
  const { household, invitations } = state
  const heading = useFocusOnChange(household?.id)

  return (
    <div className={PAGE}>
      {household ? (
        <HouseholdName household={household} headingRef={heading} />
      ) : (
        <h1 ref={heading} tabIndex={-1} className={HEADING}>
          Household
        </h1>
      )}
      <InvitationList invitations={invitations} emptyFocus={heading} />
      {household ? (
        <>
          <MemberList household={household} />
          <Invites household={household} />
          <LeaveHousehold household={household} />
          <PlanNoticesSetting on={state.planNotices} />
        </>
      ) : (
        <MakeHousehold />
      )}
      <PushSettings />
    </div>
  )
}

function LoadedHousehold() {
  const loaded = useHouseholdState()

  if (loaded.status === 'loading') return <LogoLoader />
  if (loaded.status === 'error') {
    return (
      <div className={PAGE}>
        <h1 className={HEADING}>Household</h1>
        <Alert tone='error'>{loaded.message}</Alert>
      </div>
    )
  }
  return <HouseholdContent state={loaded.state} />
}

/**
 * The person's household: who's in it and who's invited, or a way to make
 * one, with invitations to them first, and their notifications: whether
 * they're told when someone plans meals for it, and on this device.
 */
export function HouseholdPage() {
  const { status } = useSession()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <LoadedHousehold />
}

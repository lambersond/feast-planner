'use client'

import { redirect } from 'next/navigation'
import { HouseholdName } from './household-name'
import { InvitationList } from './invitation-list'
import { Invites } from './invites'
import { LeaveHousehold } from './leave-household'
import { MakeHousehold } from './make-household'
import { MemberList } from './member-list'
import { PlanNoticesSetting } from './plan-notices-setting'
import { HEADING } from './styles'
import { useFocusOnChange } from './use-focus-on-change'
import { Alert, LogoLoader } from '@/components/common'
import { PushSettings } from '@/components/push'
import { useHouseholdState } from '@/hooks/household-state'
import { useSessionStatus } from '@/hooks/use-session-status'
import type { HouseholdState } from '@/schemas/types'

const PAGE = 'flex w-full max-w-2xl flex-col gap-6 pt-8'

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
  const status = useSessionStatus()

  if (status === 'loading') return <LogoLoader />
  if (status === 'unauthenticated') redirect('/')
  return <LoadedHousehold />
}

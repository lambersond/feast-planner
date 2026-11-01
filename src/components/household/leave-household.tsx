'use client'

import { LogOut } from 'lucide-react'
import { leavingMessage } from './utils'
import { Button } from '@/components/common'
import {
  loadHouseholdState,
  updateHouseholdState,
} from '@/hooks/household-state'
import { useModals } from '@/hooks/use-modals'
import { removeMember } from '@/utils/household-api'
import type { Household } from '@/schemas/types'

/** Leaves the household, once the person has said they're sure. */
export function LeaveHousehold({
  household,
}: Readonly<{ household: Household }>) {
  const { openModal } = useModals()
  const you = household.members.find(member => member.you)

  if (!you) return

  const confirmLeave = () => {
    openModal('ConfirmationModal', {
      title: 'Leave your household?',
      message: leavingMessage(household),
      confirmLabel: 'Leave household',
      onConfirm: async () => {
        await removeMember(you.userId)
        updateHouseholdState(state => ({ ...state, household: undefined }))
        void loadHouseholdState()
      },
    })
  }

  return (
    <div>
      <Button variant='danger-ghost' icon={LogOut} onClick={confirmLeave}>
        Leave household
      </Button>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { memberName, removableMembers } from './utils'
import { loadHouseholdState, updateHousehold } from '@/hooks/household-state'
import { useModals } from '@/hooks/use-modals'
import { removeMember } from '@/utils/household-api'
import type { Household, HouseholdMember } from '@/schemas/types'

/**
 * Removing someone from the household, once the owner's said they're sure,
 * with what's said once they've gone and where focus goes then.
 */
export function useMemberRemoval(household: Household) {
  const { openModal } = useModals()
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)
  // Who was removed, and where their Remove button was, as it goes with them
  const removedFrom = useRef<{ userId: number; index: number }>(undefined)
  const [removed, setRemoved] = useState('')

  // Once they've gone, focus moves to the next Remove button, or to the
  // heading when there's none, rather than being lost with theirs
  useEffect(() => {
    const from = removedFrom.current
    const gone = (userId: number) =>
      !household.members.some(member => member.userId === userId)
    if (!from || !gone(from.userId)) return
    removedFrom.current = undefined
    const buttons = [
      ...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []),
    ]
    const next = buttons[Math.min(from.index, buttons.length - 1)]
    ;(next ?? heading.current)?.focus()
  })

  const confirmRemove = (member: HouseholdMember) => {
    const name = memberName(member)
    const index = removableMembers(household).indexOf(member)
    openModal('ConfirmationModal', {
      title: `Remove ${name}?`,
      message: `${name} won’t be in your household anymore. You can invite them again.`,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await removeMember(member.userId)
        removedFrom.current = { userId: member.userId, index }
        setRemoved(`${name} was removed.`)
        updateHousehold(shown => ({
          ...shown,
          members: shown.members.filter(
            other => other.userId !== member.userId,
          ),
        }))
        // Its name can be its members' names, which the API puts together
        void loadHouseholdState()
      },
    })
  }

  return { heading, list, removed, confirmRemove }
}

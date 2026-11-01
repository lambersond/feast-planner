import { type RefObject, useEffect, useRef, useState } from 'react'
import { loadHouseholdState, updateHousehold } from '@/hooks/household-state'
import { errorMessage } from '@/utils/error-message'
import { cancelInvite } from '@/utils/household-api'
import type { InviteFeedback } from './types'
import type { Household, HouseholdInvite } from '@/schemas/types'

// An invitation that was cancelled, or tried to be, and where its Cancel
// button was among the others
type Cancelled = { id: number; index: number }

/**
 * Cancelling the household's invitations waiting for an answer, any number
 * at once, saying how it went in `feedback`.
 */
export function useCancelInvite(
  household: Household,
  field: RefObject<HTMLInputElement | null>,
  feedback: InviteFeedback,
) {
  const { setError, setSaid } = feedback
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [cancelling, setCancelling] = useState<ReadonlySet<number>>(new Set())
  // Set once a cancel is done with, for focus to follow what's shown then,
  // as the button that had it was disabled or has gone
  const cancelled = useRef<Cancelled>(undefined)

  // Once one's cancelled, focus moves to the next Cancel button, or to the
  // address when there's none, as there's room again, or to the heading
  useEffect(() => {
    const done = cancelled.current
    if (!done || cancelling.has(done.id)) return
    cancelled.current = undefined

    const buttons = [
      ...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []),
    ]
    const stays = buttons.find(button => button.dataset.invite === `${done.id}`)
    if (stays) {
      const focused = document.activeElement
      if (!focused || focused === document.body) stays.focus()
      return
    }
    const next = buttons[Math.min(done.index, buttons.length - 1)]
    ;(next ?? field.current ?? heading.current)?.focus()
  })

  const cancel = async (waiting: HouseholdInvite) => {
    const index = household.invites
      .filter(other => other.canCancel)
      .indexOf(waiting)
    setCancelling(ids => new Set(ids).add(waiting.id))
    setError(undefined)
    setSaid('')
    try {
      await cancelInvite(waiting.id)
      updateHousehold(shown => ({
        ...shown,
        invites: shown.invites.filter(other => other.id !== waiting.id),
      }))
      setSaid(`Invitation to ${waiting.email} cancelled.`)
    } catch (error_) {
      setError(
        errorMessage(
          error_,
          'That invitation couldn’t be cancelled. Try again.',
        ),
      )
      // Focus waits to follow what's there once it's loaded again
      await loadHouseholdState()
    }
    cancelled.current = { id: waiting.id, index }
    setCancelling(ids => {
      const still = new Set(ids)
      still.delete(waiting.id)
      return still
    })
  }

  return { heading, list, cancelling, cancel }
}

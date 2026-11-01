import { type RefObject, useEffect, useRef, useState } from 'react'
import {
  loadHouseholdState,
  updateHouseholdState,
} from '@/hooks/household-state'
import { errorMessage } from '@/utils/error-message'
import { acceptInvitation, declineInvitation } from '@/utils/household-api'
import type { Invitation } from '@/schemas/types'

type Answer = { id: number; accepting: boolean }

// An invitation that was answered, and where it was in the list
type Answered = Answer & { index: number }

const buttonFor = (accepting: boolean) =>
  accepting ? 'button[data-accept]' : 'button[data-decline]'

const without = (invitations: Invitation[], id: number) =>
  invitations.filter(other => other.id !== id)

/**
 * Accepting or declining invitations to the person. What's refused is said
 * in the server's words, and what's shown is loaded again, as when the
 * invitation was cancelled or ran out. Once one goes, focus moves to the
 * next one's Accept in `list`, or to `emptyFocus` when none are left.
 */
export function useInvitationAnswers(
  invitations: Invitation[],
  {
    onAccepted,
    emptyFocus,
  }: {
    onAccepted?: VoidFunction
    emptyFocus?: RefObject<HTMLElement | null>
  },
) {
  const list = useRef<HTMLUListElement>(null)
  const [answering, setAnswering] = useState<Answer>()
  const [error, setError] = useState<string>()
  // Set once an answer's done with, for focus to follow what's shown then
  const answered = useRef<Answered>(undefined)

  // The button that had focus goes with its invitation, or was disabled
  // while it was answered, so focus moves on, or back to it when it stays
  useEffect(() => {
    const done = answered.current
    if (!done || answering) return
    answered.current = undefined

    const buttons = (selector: string) => [
      ...(list.current?.querySelectorAll<HTMLButtonElement>(selector) ?? []),
    ]
    const stays = invitations.findIndex(({ id }) => id === done.id)
    if (stays !== -1) {
      const focused = document.activeElement
      if (!focused || focused === document.body) {
        buttons(buttonFor(done.accepting))[stays]?.focus()
      }
      return
    }
    const accepts = buttons(buttonFor(true))
    const next = accepts[Math.min(done.index, accepts.length - 1)]
    ;(next ?? emptyFocus?.current)?.focus()
  })

  const answer = async (invitation: Invitation, accepting: boolean) => {
    const index = invitations.indexOf(invitation)
    setAnswering({ id: invitation.id, accepting })
    setError(undefined)
    try {
      if (accepting) {
        const household = await acceptInvitation(invitation.id)
        updateHouseholdState(state => ({
          ...state,
          household,
          invitations: without(state.invitations, invitation.id),
        }))
        // Joining shows the household, which moves focus to its heading
        setAnswering(undefined)
        onAccepted?.()
        return
      }
      await declineInvitation(invitation.id)
      updateHouseholdState(state => ({
        ...state,
        invitations: without(state.invitations, invitation.id),
      }))
    } catch (error_) {
      setError(errorMessage(error_, 'That didn’t work. Try again.'))
      // Focus waits to follow what's there once it's loaded again
      await loadHouseholdState()
    }
    answered.current = { id: invitation.id, accepting, index }
    setAnswering(undefined)
  }

  return { list, answering, error, answer }
}

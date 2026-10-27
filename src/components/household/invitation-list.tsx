'use client'

import { type RefObject, useEffect, useId, useRef, useState } from 'react'
import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { loadHouseholdState, updateHouseholdState } from './household-state'
import { Alert, Button } from '@/components/common'
import { acceptInvitation, declineInvitation } from '@/utils/household-api'
import type { Invitation } from '@/schemas/household-schema'

// Such as "Alex invited you to join The Smiths"
function invitationText({ from, household }: Invitation) {
  return `${from || 'Someone'} invited you to join ${household || 'their household'}`
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'That didn’t work. Try again.'

type Answer = { id: number; accepting: boolean }

// An invitation that was answered, and where it was in the list
type Answered = Answer & { index: number }

const buttonFor = (accepting: boolean) =>
  accepting ? 'button[data-accept]' : 'button[data-decline]'

const without = (invitations: Invitation[], id: number) =>
  invitations.filter(other => other.id !== id)

/**
 * Invitations to the person, each to accept or decline. What's refused is
 * said in the server's words, and what's shown is loaded again, as when the
 * invitation was cancelled or ran out. Once one goes, focus moves to the
 * next one's Accept, or to `emptyFocus` when none are left.
 */
export function InvitationList({
  invitations,
  onAccepted,
  emptyFocus,
  compact = false,
}: Readonly<{
  invitations: Invitation[]
  /** Runs once the person has joined the household. */
  onAccepted?: VoidFunction
  /** Where focus goes once the last one's answered or gone. */
  emptyFocus?: RefObject<HTMLElement | null>
  /** Stacked, for a popover rather than the page. */
  compact?: boolean
}>) {
  const textId = useId()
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
      setError(errorMessage(error_))
      // Focus waits to follow what's there once it's loaded again
      await loadHouseholdState()
    }
    answered.current = { id: invitation.id, accepting, index }
    setAnswering(undefined)
  }

  return (
    <div className='flex flex-col gap-3'>
      {invitations.length > 0 && (
        <ul
          ref={list}
          aria-label='Invitations to you'
          className='flex flex-col gap-3'
        >
          {invitations.map(invitation => (
            <li
              key={invitation.id}
              className={clsx(
                'flex flex-col gap-3',
                compact
                  ? 'rounded-xl bg-tertiary p-3'
                  : 'rounded-2xl border border-border-light bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
              )}
            >
              <p
                id={`${textId}-${invitation.id}`}
                className='min-w-0 wrap-anywhere'
              >
                {invitationText(invitation)}
              </p>
              <div className='flex shrink-0 gap-2'>
                <Button
                  size='sm'
                  icon={Check}
                  data-accept
                  aria-describedby={`${textId}-${invitation.id}`}
                  loading={
                    answering?.id === invitation.id && answering.accepting
                  }
                  disabled={!!answering}
                  onClick={() => answer(invitation, true)}
                >
                  Accept
                </Button>
                <Button
                  variant='secondary'
                  size='sm'
                  icon={X}
                  data-decline
                  aria-describedby={`${textId}-${invitation.id}`}
                  loading={
                    answering?.id === invitation.id && !answering.accepting
                  }
                  disabled={!!answering}
                  onClick={() => answer(invitation, false)}
                >
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}

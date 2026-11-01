'use client'

import { type RefObject, useId } from 'react'
import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { useInvitationAnswers } from './use-invitation-answers'
import { invitationText } from './utils'
import { Alert, Button } from '@/components/common'
import type { Invitation } from '@/schemas/types'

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
  const { list, answering, error, answer } = useInvitationAnswers(invitations, {
    onAccepted,
    emptyFocus,
  })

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

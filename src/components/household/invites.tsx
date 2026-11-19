'use client'

import { useId, useState } from 'react'
import { Send } from 'lucide-react'
import { CARD, CARD_HEADING } from './styles'
import { useCancelInvite } from './use-cancel-invite'
import { useSendInvite } from './use-send-invite'
import { WaitingInvite } from './waiting-invite'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useOffline } from '@/hooks/use-connectivity'
import type { Household } from '@/schemas/types'

const FULL = `Your household is full. It can have up to ${HOUSEHOLD_LIMITS.members} people, counting invitations waiting for an answer.`

/**
 * The invitations the household has sent that are waiting for an answer,
 * and a form to invite someone by email while there's room. Sending says
 * the same whether or not the address has an account, as the API does.
 * Offline, it can't be sent, and says why.
 */
export function Invites({ household }: Readonly<{ household: Household }>) {
  const headingId = useId()
  const fieldId = useId()
  const [error, setError] = useState<string>()
  const [said, setSaid] = useState('')
  const feedback = { setError, setSaid }
  const { field, fullText, email, setEmail, sending, invite } =
    useSendInvite(feedback)
  const { heading, list, cancelling, cancel } = useCancelInvite(
    household,
    field,
    feedback,
  )
  const offline = useOffline()

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2
        id={headingId}
        ref={heading}
        tabIndex={-1}
        className={`${CARD_HEADING} outline-none`}
      >
        Invitations
      </h2>
      {household.invites.length > 0 && (
        <ul
          ref={list}
          aria-label='Waiting for an answer'
          className='-my-2 divide-y divide-border-light'
        >
          {household.invites.map(waiting => (
            <WaitingInvite
              key={waiting.id}
              invite={waiting}
              cancelling={cancelling.has(waiting.id)}
              onCancel={() => cancel(waiting)}
            />
          ))}
        </ul>
      )}
      <div className='flex flex-col gap-2'>
        {household.full ? (
          <p
            ref={fullText}
            tabIndex={-1}
            className='text-text-secondary outline-none'
          >
            {FULL}
          </p>
        ) : (
          <form
            onSubmit={invite}
            noValidate
            aria-label='Invite someone'
            className='flex flex-col gap-2 sm:flex-row sm:items-end'
          >
            <Input
              ref={field}
              name={fieldId}
              label='Email address'
              type='email'
              value={email}
              onChange={event => setEmail(event.target.value)}
              autoComplete='off'
              autoCapitalize='none'
              spellCheck={false}
              enterKeyHint='send'
              hideError
              containerClassName='min-w-0 flex-1'
              className='h-11'
            />
            <Button
              type='submit'
              icon={Send}
              loading={sending}
              disabled={offline}
              title={offline ? OFFLINE_MESSAGE : undefined}
            >
              Send invitation
            </Button>
          </form>
        )}
        {/* Always there, so what's said in it is announced */}
        <p role='status' className='text-sm text-text-secondary wrap-anywhere'>
          {said}
        </p>
      </div>
      {error && <Alert tone='error'>{error}</Alert>}
    </section>
  )
}

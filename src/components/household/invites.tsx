'use client'

import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Send } from 'lucide-react'
import {
  loadHouseholdState,
  updateHousehold,
  updateHouseholdState,
} from './household-state'
import { CARD, CARD_HEADING } from './styles'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'
import {
  type Household,
  type HouseholdInvite,
  inviteSchema,
} from '@/schemas/household-schema'
import { cancelInvite, inviteToHousehold } from '@/utils/household-api'

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

const FULL = `Your household is full. It can have up to ${HOUSEHOLD_LIMITS.members} people, counting invitations waiting for an answer.`

function WaitingInvite({
  invite,
  cancelling,
  onCancel,
}: Readonly<{
  invite: HouseholdInvite
  cancelling: boolean
  onCancel: VoidFunction
}>) {
  return (
    <li className='flex items-center gap-3 py-3'>
      {/* Addresses can be long without a space */}
      <p className='min-w-0 flex-1 text-text-secondary wrap-anywhere'>
        <span className='font-semibold text-text-primary'>{invite.email}</span>
        {`, invited by ${invite.invitedBy || 'a member'}, waiting for an answer`}
      </p>
      {invite.canCancel && (
        <Button
          variant='secondary'
          size='sm'
          data-invite={invite.id}
          aria-label={`Cancel the invitation to ${invite.email}`}
          loading={cancelling}
          onClick={onCancel}
        >
          Cancel
        </Button>
      )}
    </li>
  )
}

// An invitation that was cancelled, or tried to be, and where its Cancel
// button was among the others
type Cancelled = { id: number; index: number }

// Where focus goes after sending: back to the address for another, or to
// the line saying the household's full, as the form's gone
type AfterSend = 'field' | 'full'

/**
 * The invitations the household has sent that are waiting for an answer,
 * and a form to invite someone by email while there's room. Sending says
 * the same whether or not the address has an account, as the API does.
 */
export function Invites({ household }: Readonly<{ household: Household }>) {
  const headingId = useId()
  const fieldId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const fullText = useRef<HTMLParagraphElement>(null)
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [cancelling, setCancelling] = useState<ReadonlySet<number>>(new Set())
  const [error, setError] = useState<string>()
  const [said, setSaid] = useState('')
  // Set once a send or a cancel is done with, for focus to follow what's
  // shown then, as the button that had it was disabled or has gone
  const afterSend = useRef<AfterSend>(undefined)
  const cancelled = useRef<Cancelled>(undefined)

  useEffect(() => {
    const sent = afterSend.current
    if (!sent || sending) return
    afterSend.current = undefined
    ;(sent === 'full' ? fullText : field).current?.focus()
  })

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

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending) return
    setError(undefined)
    setSaid('')
    const parsed = inviteSchema.safeParse({ email })
    if (!parsed.success) {
      setError('Enter an email address.')
      return
    }

    setSending(true)
    try {
      const invited = await inviteToHousehold(parsed.data.email)
      updateHouseholdState(state => ({ ...state, household: invited }))
      setEmail('')
      setSaid(`Invitation sent to ${parsed.data.email}.`)
      afterSend.current = invited.full ? 'full' : 'field'
    } catch (error_) {
      setError(
        errorMessage(error_, 'That invitation couldn’t be sent. Try again.'),
      )
      // To change the address, or send it again
      afterSend.current = 'field'
    }
    setSending(false)
  }

  const cancel = async (waiting: HouseholdInvite, index: number) => {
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

  const cancellable = household.invites.filter(waiting => waiting.canCancel)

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
              onCancel={() => cancel(waiting, cancellable.indexOf(waiting))}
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
            <Button type='submit' icon={Send} loading={sending}>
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

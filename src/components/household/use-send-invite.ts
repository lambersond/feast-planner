import { type FormEvent, useEffect, useRef, useState } from 'react'
import { updateHouseholdState } from '@/hooks/household-state'
import { inviteSchema } from '@/schemas/household-schema'
import { errorMessage } from '@/utils/error-message'
import { inviteToHousehold } from '@/utils/household-api'
import type { InviteFeedback } from './types'

// Where focus goes after sending: back to the address for another, or to
// the line saying the household's full, as the form's gone
type AfterSend = 'field' | 'full'

/**
 * Inviting someone to the household by email. Sending says the same
 * whether or not the address has an account, as the API does.
 */
export function useSendInvite({ setError, setSaid }: InviteFeedback) {
  const field = useRef<HTMLInputElement>(null)
  const fullText = useRef<HTMLParagraphElement>(null)
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  // Set once a send is done with, for focus to follow what's shown then, as
  // the button that had it was disabled
  const afterSend = useRef<AfterSend>(undefined)

  useEffect(() => {
    const sent = afterSend.current
    if (!sent || sending) return
    afterSend.current = undefined
    ;(sent === 'full' ? fullText : field).current?.focus()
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

  return { field, fullText, email, setEmail, sending, invite }
}

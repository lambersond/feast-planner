'use client'

import { type FormEvent, useId, useState } from 'react'
import { UsersRound } from 'lucide-react'
import { updateHouseholdState } from './household-state'
import { CARD } from './styles'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'
import { createHousehold } from '@/utils/household-api'

const others = HOUSEHOLD_LIMITS.members - 1

/** For someone not in a household: what one is, and a form to make one. */
export function MakeHousehold() {
  const fieldId = useId()
  const [name, setName] = useState('')
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string>()

  const make = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (making) return
    setMaking(true)
    setError(undefined)
    try {
      const household = await createHousehold(name.trim())
      updateHouseholdState(state => ({ ...state, household }))
    } catch (error_) {
      setError(
        error_ instanceof Error
          ? error_.message
          : 'Your household couldn’t be made. Try again.',
      )
      setMaking(false)
    }
  }

  return (
    <section aria-label='Make a household' className={CARD}>
      <p>
        {`A household is the people you cook and shop with. Invite up to ${others} others by email.`}
      </p>
      <form
        onSubmit={make}
        noValidate
        className='flex flex-col gap-2 sm:flex-row sm:items-end'
      >
        <Input
          name={fieldId}
          label='Name (optional)'
          type='text'
          value={name}
          onChange={event => setName(event.target.value)}
          maxLength={HOUSEHOLD_LIMITS.nameLength}
          autoComplete='off'
          autoCapitalize='words'
          enterKeyHint='done'
          placeholder='The Smiths'
          hideError
          containerClassName='min-w-0 flex-1'
          className='h-11'
        />
        <Button type='submit' icon={UsersRound} loading={making}>
          Make household
        </Button>
      </form>
      {error && <Alert tone='error'>{error}</Alert>}
    </section>
  )
}

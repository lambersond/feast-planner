'use client'

import { useId } from 'react'
import { UsersRound } from 'lucide-react'
import { CARD } from './styles'
import { useMakeHousehold } from './use-make-household'
import { Alert, Button, Input } from '@/components/common'
import { HOUSEHOLD_LIMITS } from '@/constants'

const others = HOUSEHOLD_LIMITS.members - 1

/** For someone not in a household: what one is, and a form to make one. */
export function MakeHousehold() {
  const fieldId = useId()
  const { name, setName, making, error, make } = useMakeHousehold()

  return (
    <section aria-label='Make a household' className={CARD}>
      <p>
        {`A household is the people you cook and shop with. Invite up to ${others} others by email. Your pantry and the swaps you keep, if you have them, become the household’s.`}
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

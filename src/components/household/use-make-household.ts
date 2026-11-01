import { type FormEvent, useState } from 'react'
import { updateHouseholdState } from '@/hooks/household-state'
import { errorMessage } from '@/utils/error-message'
import { createHousehold } from '@/utils/household-api'

/**
 * Making a household with the name given, or none. Once it's made, the
 * page shows it in place of the form, so making stays on until then.
 */
export function useMakeHousehold() {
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
        errorMessage(error_, 'Your household couldn’t be made. Try again.'),
      )
      setMaking(false)
    }
  }

  return { name, setName, making, error, make }
}

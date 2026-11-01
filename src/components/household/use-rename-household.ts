import { type FormEvent, useState } from 'react'
import { updateHouseholdState } from '@/hooks/household-state'
import { errorMessage } from '@/utils/error-message'
import { renameHousehold } from '@/utils/household-api'

/**
 * Renaming the household from its current name, or clearing its name to go
 * back to its members' names, with what's said when that fails.
 */
export function useRenameHousehold(current: string, onRenamed: VoidFunction) {
  const [name, setName] = useState(current)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(undefined)
    try {
      const renamed = await renameHousehold(name.trim())
      updateHouseholdState(state => ({ ...state, household: renamed }))
      onRenamed()
    } catch (error_) {
      setError(errorMessage(error_, 'That name couldn’t be saved. Try again.'))
    }
    setSaving(false)
  }

  return { name, setName, saving, error, save }
}

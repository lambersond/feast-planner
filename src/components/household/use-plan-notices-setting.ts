import { useRef, useState } from 'react'
import { updateHouseholdState } from '@/hooks/household-state'
import { errorMessage } from '@/utils/error-message'
import { setPlanNotices } from '@/utils/household-api'

// Shown at once, in the bell's household state too
const show = (planNotices: boolean) =>
  updateHouseholdState(state => ({ ...state, planNotices }))

/**
 * Changing whether the person is told when someone else in the household
 * plans meals for it: shown at once, saved, and back as it was when that
 * fails. A change while one saves waits for the next tap.
 */
export function usePlanNoticesSetting() {
  const saving = useRef(false)
  const [said, setSaid] = useState('')
  const [error, setError] = useState<string>()

  const change = async (next: boolean) => {
    if (saving.current) return
    saving.current = true
    setSaid('')
    setError(undefined)
    show(next)
    try {
      await setPlanNotices(next)
      setSaid('Saved')
    } catch (error_) {
      show(!next)
      setError(
        errorMessage(error_, 'That setting couldn’t be saved. Try again.'),
      )
    }
    saving.current = false
  }

  return { said, error, change }
}

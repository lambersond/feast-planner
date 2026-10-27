'use client'

import { useId, useRef, useState } from 'react'
import { updateHouseholdState } from './household-state'
import { CARD, CARD_HEADING } from './styles'
import { Alert, Switch } from '@/components/common'
import { setPlanNotices } from '@/utils/household-api'

const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'That setting couldn’t be saved. Try again.'

// Shown at once, in the bell's household state too
const show = (planNotices: boolean) =>
  updateHouseholdState(state => ({ ...state, planNotices }))

/**
 * Whether the person is told when someone else in the household plans
 * meals for it, saved as soon as it's changed, and back as it was when
 * that fails. The switch stays usable while it saves, so focus stays on
 * it; a change meanwhile waits for the next tap.
 */
export function PlanNoticesSetting({ on }: Readonly<{ on: boolean }>) {
  const headingId = useId()
  const switchId = useId()
  const hintId = useId()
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
      setError(errorMessage(error_))
    }
    saving.current = false
  }

  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h2 id={headingId} className={CARD_HEADING}>
        Notifications
      </h2>
      <div className='flex flex-col gap-1'>
        <Switch
          name={switchId}
          role='switch'
          size='lg'
          label='Tell me when someone plans meals for the household'
          labelClassName='min-h-11 font-semibold text-text-primary'
          checked={on}
          onChange={event => change(event.target.checked)}
          aria-describedby={hintId}
        />
        <p id={hintId} className='text-sm text-text-secondary'>
          In the bell, and on devices with notifications on.
        </p>
        {/* Always there, so what's said in it is announced */}
        <p role='status' className='text-sm text-text-secondary'>
          {said}
        </p>
      </div>
      {error && <Alert tone='error'>{error}</Alert>}
    </section>
  )
}

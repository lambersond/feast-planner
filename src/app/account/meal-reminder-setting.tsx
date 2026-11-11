'use client'

import { useId, useMemo } from 'react'
import { useMealReminder } from './use-meal-reminder'
import {
  knownTimeZones,
  REMINDER_HOURS,
  reminderNote,
  timeZoneGroups,
} from './utils'
import { Alert, CircularLoader, Select, Switch } from '@/components/common'
import type { MealReminderSettingProps } from './types'

const HINT = 'text-sm text-text-secondary'

/**
 * Whether the person gets a notification of the day's meals each day, and
 * at what hour in which time zone, saved as soon as it's changed, and back
 * as it was when that fails. While it's on, says so when it won't reach
 * this device, as `push` has it. The switch stays usable while it saves,
 * so focus stays on it.
 */
export function MealReminderSetting({
  push,
}: Readonly<MealReminderSettingProps>) {
  const switchId = useId()
  const hintId = useId()
  const hourId = useId()
  const zoneId = useId()
  const { shown, loadError, said, error, change } = useMealReminder()
  const shownZone = shown?.timeZone
  const groups = useMemo(
    () => timeZoneGroups(knownTimeZones(shownZone ? [shownZone] : [])),
    [shownZone],
  )

  if (loadError) return <Alert tone='error'>{loadError}</Alert>
  if (!shown) {
    return <CircularLoader size='sm' label='Loading your reminder' />
  }

  const note = shown.on ? reminderNote(push) : undefined

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-col gap-1'>
        <Switch
          name={switchId}
          role='switch'
          size='lg'
          label='Remind me of today’s meals'
          labelClassName='min-h-11 font-semibold text-text-primary'
          checked={shown.on}
          onChange={event => change({ on: event.target.checked })}
          aria-describedby={hintId}
        />
        <p id={hintId} className={HINT}>
          Once a day, only on days with meals planned by then. Notifications
          need to be on for this device.
        </p>
      </div>
      {shown.on && (
        <div className='grid gap-3 sm:grid-cols-2'>
          <Select
            name={hourId}
            label='Hour'
            size='lg'
            value={shown.hour}
            onChange={event => change({ hour: Number(event.target.value) })}
          >
            {REMINDER_HOURS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            name={zoneId}
            label='Time zone'
            size='lg'
            value={shown.timeZone}
            onChange={event => change({ timeZone: event.target.value })}
          >
            {groups.map(({ region, zones }) => (
              <optgroup key={region} label={region}>
                {zones.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
      )}
      {note && <p className='text-sm font-semibold'>{note}</p>}
      {/* Always there, so what's said in it is announced */}
      <p role='status' className={HINT}>
        {said}
      </p>
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}

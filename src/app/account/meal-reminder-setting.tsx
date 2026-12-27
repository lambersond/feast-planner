'use client'

import { useId, useMemo } from 'react'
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
 * at what hour in which time zone, from useMealReminder, which saves it as
 * soon as it's changed, and puts it back as it was when that fails. While
 * it's on, says so when it won't reach this device, as `push` has it, with
 * the way to turn notifications on, from `onTurnOn`. The switch stays
 * usable while it saves, so focus stays on it.
 */
export function MealReminderSetting({
  reminder,
  push,
  onTurnOn,
}: Readonly<MealReminderSettingProps>) {
  const switchId = useId()
  const hintId = useId()
  const hourId = useId()
  const zoneId = useId()
  const { shown, loadError, said, error, change } = reminder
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
        <div className='flex flex-col gap-3'>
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
      {note && (
        <div className='flex flex-wrap items-center gap-x-3 rounded-xl bg-page px-3.5 py-1.5'>
          <p className='flex-[1_1_16rem] py-1.5 text-sm'>{note}</p>
          {onTurnOn && (
            <button
              type='button'
              onClick={onTurnOn}
              className='min-h-11 rounded font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
            >
              Turn them on
            </button>
          )}
        </div>
      )}
      {/* Always there, so what's said in it is announced */}
      <p role='status' className={HINT}>
        {said}
      </p>
      {error && <Alert tone='error'>{error}</Alert>}
    </div>
  )
}

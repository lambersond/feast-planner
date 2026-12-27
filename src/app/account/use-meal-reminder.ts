import { useEffect, useRef, useState } from 'react'
import { fetchReminder, saveReminder } from './reminder-api'
import { deviceTimeZone, toSetting } from './utils'
import { errorMessage } from '@/utils/error-message'
import type { MealReminderState, ShownReminder } from './types'

// When a reminder comes until it's set: early, before most people's day
const DEFAULT_HOUR = 7

/**
 * The person's daily reminder of the day's meals, once it's loaded, or why
 * it couldn't be, and changing it: shown at once and saved, a change at a
 * time, with what's said when it's saved, and back as it was saved last
 * when that fails. A change while one saves is saved after it. Off, it
 * shows the hour it would come and this device's time zone.
 */
export function useMealReminder(): MealReminderState {
  const [shown, setShown] = useState<ShownReminder>()
  const [loadError, setLoadError] = useState<string>()
  const [said, setSaid] = useState('')
  const [error, setError] = useState<string>()
  const saved = useRef<ShownReminder>(undefined)
  const wanted = useRef<ShownReminder>(undefined)
  const saving = useRef(false)

  useEffect(() => {
    let current = true
    fetchReminder()
      .then(setting => {
        if (!current) return
        const loaded = {
          hour: DEFAULT_HOUR,
          timeZone: deviceTimeZone(),
          ...setting,
        }
        saved.current = loaded
        wanted.current = loaded
        setShown(loaded)
      })
      .catch(error_ => {
        if (current) setLoadError(errorMessage(error_, ''))
      })
    return () => {
      current = false
    }
  }, [])

  const save = async () => {
    if (saving.current) return
    saving.current = true
    setSaid('')
    setError(undefined)
    try {
      while (wanted.current && wanted.current !== saved.current) {
        const next = wanted.current
        await saveReminder(toSetting(next))
        saved.current = next
      }
      setSaid('Saved')
    } catch (error_) {
      wanted.current = saved.current
      setShown(saved.current)
      setError(errorMessage(error_, 'Your reminder couldn’t be saved.'))
    }
    saving.current = false
  }

  const change = (changes: Partial<ShownReminder>) => {
    if (!wanted.current) return
    const next = { ...wanted.current, ...changes }
    wanted.current = next
    setShown(next)
    void save()
  }

  return { shown, loadError, said, error, change }
}

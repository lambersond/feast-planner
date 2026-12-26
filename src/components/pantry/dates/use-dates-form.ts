import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { datesProblems } from './utils'
import { storedDay } from '@/utils/pantry-items'
import type { DatesPanelProps, DatesProblems } from './types'
import type { PantryDates } from '@/schemas/types'

/**
 * The dates panel's two dates, starting from what the item has, with
 * Stored on no later than today, and saving them. What's wrong with either
 * is said under it, with focus on the first, and nothing is sent. Once
 * they're saved, the panel closes; when they can't be, it says why and
 * keeps both dates as picked.
 */
export function useDatesForm({
  item,
  today,
  onSave,
  onClose,
}: Readonly<DatesPanelProps>) {
  const [storedOn, setStoredOn] = useState(() => storedDay(item, today))
  const [expiresOn, setExpiresOn] = useState(item.expiresOn ?? '')
  const [problems, setProblems] = useState<DatesProblems>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const storedOnRef = useRef<HTMLInputElement>(null)
  const expiresOnRef = useRef<HTMLInputElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  // Whether the panel's still open, so a save that's answered after it's
  // closed, with ✕ or Escape, doesn't close another
  const open = useRef(false)

  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  // A change takes away what was said was wrong with that date
  const changeStoredOn = (day: string) => {
    setStoredOn(day)
    setProblems(current => ({ ...current, storedOn: undefined }))
  }

  const changeExpiresOn = (day: string) => {
    setExpiresOn(day)
    setProblems(current => ({ ...current, expiresOn: undefined }))
  }

  // No expiry date. Its button goes, so focus goes to Save, as on a date
  // field a phone could open its calendar again.
  const clear = () => {
    changeExpiresOn('')
    saveRef.current?.focus()
  }

  // The dates to send, or nothing when one's wrong, saying so. A date
  // field's value is '' until a whole date is typed, so only its validity
  // says one's half typed. What's wrong shows before focus moves, so a
  // screen reader reads it out with the field.
  const checked = (): PantryDates | undefined => {
    const expiryUnfinished = expiresOnRef.current?.validity.badInput ?? false
    const found = datesProblems(
      { storedOn, expiresOn, expiryUnfinished },
      today,
    )
    flushSync(() => setProblems(found))
    if (found.storedOn) {
      storedOnRef.current?.focus()
      return undefined
    }
    if (found.expiresOn) {
      expiresOnRef.current?.focus()
      return undefined
    }
    return expiresOn ? { storedOn, expiresOn } : { storedOn }
  }

  const save = async () => {
    setError(undefined)
    const dates = checked()
    if (!dates) return
    setSaving(true)
    const outcome = await onSave(item.id, dates)
    if (!open.current) return
    if (outcome.ok) {
      onClose()
      return
    }
    setError(outcome.message)
    setSaving(false)
  }

  return {
    storedOn,
    expiresOn,
    problems,
    saving,
    error,
    refs: { storedOn: storedOnRef, expiresOn: expiresOnRef, save: saveRef },
    changeStoredOn,
    changeExpiresOn,
    clear,
    save,
  }
}

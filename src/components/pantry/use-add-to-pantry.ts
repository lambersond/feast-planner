import { type ChangeEvent, type SubmitEvent, useState } from 'react'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { afterSending, namesFromText, namesPastLimit } from '@/utils/item-names'
import type { AddToPantryProps } from './types'

/**
 * What's written to add to the pantry, split as the shopping list splits
 * what's added to it, and adding it: as many things as one add takes, with
 * what's written past them left in the field for the next, saying so, and
 * what's written while it's sent after them. Focus goes back to the field
 * once an add is done, to keep adding.
 */
export function useAddToPantry({
  fieldRef,
  onAdd,
}: Pick<AddToPantryProps, 'fieldRef' | 'onAdd'>) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const names = namesFromText(text, LIMITS.perAdd)

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    setText(event.target.value)
  }

  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (names.length === 0 || saving) return

    const sent = text
    const rest = namesPastLimit(sent, LIMITS.perAdd)
    setSaving(true)
    const { ok } = await onAdd(names, rest.length > 0)
    // A failed add stays as it is, to try again
    if (ok) setText(current => afterSending(current, sent, rest.join(', ')))
    setSaving(false)
    fieldRef.current?.focus()
  }

  return { text, names, saving, onChange, add }
}

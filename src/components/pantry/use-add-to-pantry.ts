import { type ChangeEvent, type SubmitEvent, useState } from 'react'
import { useDictatedField } from '@/components/common'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import { afterSending, namesFromText, namesPastLimit } from '@/utils/item-names'
import type { AddToPantryProps } from './types'

/**
 * What's written to add to the pantry, typed or said, split as the shopping
 * list splits what's added to it, and adding it: as many things as one add
 * takes, with what's written past them left in the field for the next,
 * saying so, and what's written while it's sent after them. Dictation, and
 * where focus goes once an add is done, are as the shopping list has them.
 */
export function useAddToPantry({
  fieldRef,
  status,
  error,
  onAdd,
  onDictate,
}: AddToPantryProps) {
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const dictation = useDictatedField({
    text,
    setText,
    saving,
    fieldRef,
    onStart: onDictate,
    status,
    error,
  })
  const names = namesFromText(text, LIMITS.perAdd)

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    dictation.changed(event.target.value)
    setText(event.target.value)
  }

  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (names.length === 0 || saving) return

    dictation.adding()
    const sent = text
    const rest = namesPastLimit(sent, LIMITS.perAdd)
    setSaving(true)
    const { ok } = await onAdd(names, rest.length > 0)
    // A failed add stays as it is, to try again
    if (ok) {
      setText(current => afterSending(current, sent, rest.join(', ')))
      dictation.added()
    }
    setSaving(false)
  }

  return {
    text,
    names,
    saving,
    status: dictation.status,
    error: dictation.error,
    supported: dictation.supported,
    listening: dictation.listening,
    microphone: dictation.microphone,
    dictate: dictation.dictate,
    onChange,
    add,
  }
}

import {
  type ChangeEvent,
  type SubmitEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { addedMessage, LEFT_OVER, waitingToAdd } from './add-messages'
import { FAILED } from './constants'
import { useJustForMe } from './just-for-me'
import { addShoppingItems } from './shopping-list-api'
import { useListOutbox } from './use-list-outbox'
import { useDictatedField } from '@/components/common'
import { notePlanScope } from '@/hooks/plan-scope'
import { errorMessage } from '@/utils/error-message'
import { afterSending, namesFromText, namesPastLimit } from '@/utils/item-names'
import type { AddItemsProps, SavedList } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

/**
 * What's written to add to the list, typed or said, and adding it: the
 * things it splits into, what's said once they're added, and where focus
 * goes after an add or once one of them is taken out. In a household, it
 * goes on the household's list, unless the person chose, in this browser,
 * to add things just for themselves. Offline, what's added is kept on the
 * device to add once there's a connection, showing as waiting.
 */
export function useAddItems({
  inHousehold,
  today,
  lists,
  onAdded,
  fieldRef,
}: AddItemsProps) {
  const [justForMe, chooseJustForMe] = useJustForMe()
  const scope: PlanScopeName = inHousehold && !justForMe ? 'household' : 'me'
  const addButton = useRef<HTMLButtonElement>(null)
  const preview = useRef<HTMLUListElement>(null)
  const outbox = useListOutbox()
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const [status, setStatus] = useState('')
  const dictation = useDictatedField({
    text,
    setText,
    saving,
    fieldRef,
    onStart: () => {
      setError(undefined)
      setStatus('')
    },
    status,
    error,
  })
  // Where in the things to add one was just taken out
  const droppedAt = useRef<number>(undefined)

  // Once one of the things to add is taken out, focus moves to the next, or
  // the one before, or to adding once there's only one. Not to the field,
  // which would open a phone's keyboard.
  useEffect(() => {
    const index = droppedAt.current
    if (index === undefined) return
    droppedAt.current = undefined
    const chips = preview.current?.querySelectorAll('button')
    ;(chips?.[Math.min(index, chips.length - 1)] ?? addButton.current)?.focus()
  })

  const names = namesFromText(text)
  const rest = namesPastLimit(text)

  // Takes one of the things to add out of the field, which then has the rest
  // as they'll be added, and what's left for the next add after them
  const drop = (index: number) => {
    const kept = [...names.filter((_, at) => at !== index), ...rest].join(', ')
    dictation.changed(kept)
    setText(kept)
    droppedAt.current = index
    setError(undefined)
  }

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    dictation.changed(event.target.value)
    setText(event.target.value)
    setError(undefined)
  }

  // Shows the list an add returns, saying what it added
  const shownAdded = ({ list, scope: addedTo }: SavedList) => {
    // Their own, when the household's was asked for, as after they left it
    // on another device, which loads the lists again
    notePlanScope(scope, addedTo)
    const justForYou = inHousehold && addedTo === 'me'
    const message = addedMessage(names, lists[addedTo]?.list, list, justForYou)
    onAdded(addedTo, list)
    return message
  }

  const add = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (names.length === 0 || saving) return

    dictation.adding()
    const sent = text
    setSaving(true)
    setError(undefined)
    setStatus('')
    try {
      const saved = await outbox.save(
        { kind: 'add', scope, names, from: today },
        () => addShoppingItems(scope, today, names),
      )
      const message = saved
        ? shownAdded(saved)
        : waitingToAdd(names, inHousehold && scope === 'me')
      setText(current => afterSending(current, sent, rest.join(', ')))
      dictation.added()
      setStatus(rest.length > 0 ? `${message} ${LEFT_OVER}` : message)
    } catch (error_) {
      setText(current => afterSending(current, sent, sent))
      setError(errorMessage(error_, FAILED.add))
    }
    setSaving(false)
  }

  return {
    justForMe,
    chooseJustForMe,
    text,
    names,
    rest,
    saving,
    error: dictation.error,
    status: dictation.status,
    supported: dictation.supported,
    listening: dictation.listening,
    refs: { microphone: dictation.microphone, addButton, preview },
    dictate: dictation.dictate,
    drop,
    onChange,
    add,
  }
}

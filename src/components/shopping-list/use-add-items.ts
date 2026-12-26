import {
  type ChangeEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { addedMessage, LEFT_OVER, waitingToAdd } from './add-messages'
import { afterSending, withHeard } from './added-items'
import { FAILED } from './constants'
import { useJustForMe } from './just-for-me'
import { addShoppingItems } from './shopping-list-api'
import { useDictation } from './use-dictation'
import { useListOutbox } from './use-list-outbox'
import { notePlanScope } from '@/hooks/plan-scope'
import { errorMessage } from '@/utils/error-message'
import { namesFromText, namesPastLimit } from '@/utils/item-names'
import type { AddItemsProps, SavedList } from './types'
import type { PlanScopeName } from '@/schemas/household-schema'

const LISTENING = 'Listening… pause or say “next” between things'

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
  const microphone = useRef<HTMLButtonElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const preview = useRef<HTMLUListElement>(null)
  const dictation = useDictation()
  const outbox = useListOutbox()
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const [status, setStatus] = useState('')
  // What was written before dictation started, for it to go after
  const written = useRef('')
  // Which dictation the field follows. Typing or adding stops it following.
  const following = useRef(0)
  // Whether some of what's written was said, for where focus goes after
  const said = useRef(false)
  // Where focus goes once an add is done and the form can take it
  const refocus = useRef<'microphone' | 'field'>(undefined)
  // Where in the things to add one was just taken out
  const droppedAt = useRef<number>(undefined)

  useEffect(() => {
    if (saving || !refocus.current) return
    const button = refocus.current === 'microphone' && microphone.current
    ;(button || fieldRef.current)?.focus()
    refocus.current = undefined
  })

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

  // Stops dictation writing into the field, as once it's been changed
  const stopFollowing = () => {
    following.current += 1
    if (dictation.listening) dictation.stop()
  }

  const dictate = () => {
    if (dictation.listening) {
      dictation.stop()
      return
    }
    setError(undefined)
    setStatus('')
    following.current += 1
    const session = following.current
    written.current = text
    dictation.start(heard => {
      if (following.current !== session) return
      const next = withHeard(written.current, heard)
      if (next !== written.current) said.current = true
      setText(next)
    })
  }

  // Takes one of the things to add out of the field, which then has the rest
  // as they'll be added, and what's left for the next add after them
  const drop = (index: number) => {
    stopFollowing()
    setText([...names.filter((_, at) => at !== index), ...rest].join(', '))
    droppedAt.current = index
    setError(undefined)
    dictation.clearError()
  }

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    stopFollowing()
    // Writing more while an add is sent keeps focus where it is
    if (saving) refocus.current = undefined
    setText(event.target.value)
    if (!event.target.value) said.current = false
    setError(undefined)
    dictation.clearError()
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

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (names.length === 0 || saving) return

    stopFollowing()
    const sent = text
    setSaving(true)
    setError(undefined)
    setStatus('')
    dictation.clearError()
    // After saying things, back to the microphone, without opening a phone's
    // keyboard; after typing, back to the field to keep adding
    refocus.current = said.current ? 'microphone' : 'field'
    try {
      const saved = await outbox.save(
        { kind: 'add', scope, names, from: today },
        () => addShoppingItems(scope, today, names),
      )
      const message = saved
        ? shownAdded(saved)
        : waitingToAdd(names, inHousehold && scope === 'me')
      setText(current => afterSending(current, sent, rest.join(', ')))
      said.current = false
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
    error: error ?? dictation.error,
    status: dictation.listening ? LISTENING : status,
    supported: dictation.supported,
    listening: dictation.listening,
    refs: { microphone, addButton, preview },
    dictate,
    drop,
    onChange,
    add,
  }
}

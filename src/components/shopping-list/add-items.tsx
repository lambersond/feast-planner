'use client'

import {
  type ChangeEvent,
  type FormEvent,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { Mic, Plus, X } from 'lucide-react'
import { Alert, Button, Input } from '@/components/common'
import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'
import { type Heard, useDictation } from '@/hooks/use-dictation'
import {
  namesFromText,
  namesPastLimit,
  withSpokenBreaks,
} from '@/utils/added-items'
import { addShoppingItems } from '@/utils/shopping-list-api'
import type { PlanScopeName } from '@/schemas/household-schema'
import type {
  ShoppingList,
  ShoppingListItem,
} from '@/schemas/shopping-list-schema'

const LISTENING = 'Listening… pause or say “next” between things'

// Past a few, how many reads better than every name
const FEW = 3

// Such as "Milk, Eggs and Bread", or "4 things"
function thingsPhrase(names: string[]) {
  if (names.length > FEW) return `${names.length} things`
  if (names.length === 1) return names[0]
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('en') === b.toLocaleLowerCase('en')

const isOn = (item: ShoppingListItem) => item.custom && !item.checked

// What the add put on the list: things new to it, and things that were
// checked off but are needed again. Only what was sent counts, as what was
// added on another device since this list was shown is new to it too.
function newlyOn(
  names: string[],
  before: ShoppingList | undefined,
  after: ShoppingList,
) {
  const wereOn = new Set(
    before?.items.filter(item => isOn(item)).map(item => item.id),
  )
  return after.items.filter(
    item =>
      isOn(item) &&
      !wereOn.has(item.id) &&
      names.some(name => sameName(item.name, name)),
  )
}

// What to say once things are added, comparing the list before and after
function addedMessage(
  names: string[],
  before: ShoppingList | undefined,
  after: ShoppingList,
) {
  const added = newlyOn(names, before, after).map(item => item.name)
  if (added.length > 0) return `Added ${thingsPhrase(added)}.`

  // As the list has them, which can differ from how they were written
  const already = names.map(
    name =>
      after.items.find(item => item.custom && sameName(item.name, name))
        ?.name ?? name,
  )
  return `${thingsPhrase(already)} ${already.length === 1 ? 'is' : 'are'} already on the list.`
}

const LEFT_OVER = `You can add up to ${LIMITS.perAdd} at once, so the rest are left to add.`

// Under the things to add, when there are more than one add takes
const leftForNext = (count: number) =>
  `${count} more ${count === 1 ? 'is' : 'are'} left for the next add.`

// Dictation goes after what's already written, each part after a comma, with
// the words said between things, such as "next", written as commas too, and
// without the full stop Safari can end a part with. Until there's a thing
// heard, such as when only "next" was said, what's written is as it was, so
// the comma typed at its end stays to keep what's typed after apart.
function withHeard(written: string, { final, interim }: Heard) {
  const heard = [...final, interim]
    .map(part => withSpokenBreaks(part).replace(/[.!?]+$/, ''))
    .filter(Boolean)
  if (heard.length === 0) return written
  return [written.replace(/[\s,;]+$/, ''), ...heard].filter(Boolean).join(', ')
}

/**
 * What the field has once an add is done, as more can be written while it's
 * sent: what's written since goes after `kept`, the part of what was sent
 * that stays. When what was sent was changed, all of it stays as it is.
 */
function afterSending(current: string, sent: string, kept: string) {
  if (current === sent) return kept
  if (!current.startsWith(sent)) return current
  const since = current.slice(sent.length).replace(/^[\s,;]+/, '')
  return [kept.replace(/[\s,;]+$/, ''), since].filter(Boolean).join(', ')
}

/**
 * Adds things to the shopping list that no recipe needs, typed or said, one
 * or several at once.
 */
export function AddItems({
  scope,
  today,
  list,
  onAdded,
  fieldRef,
}: Readonly<{
  /** The plan whose list it adds to. */
  scope: PlanScopeName
  today: string
  /** The list as shown, to say what an add changed. */
  list?: ShoppingList
  onAdded: (list: ShoppingList) => void
  fieldRef: RefObject<HTMLInputElement | null>
}>) {
  const fieldId = useId()
  const previewId = useId()
  const microphone = useRef<HTMLButtonElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const preview = useRef<HTMLUListElement>(null)
  const dictation = useDictation()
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
      const added = await addShoppingItems(scope, today, names)
      const message = addedMessage(names, list, added)
      onAdded(added)
      setText(current => afterSending(current, sent, rest.join(', ')))
      said.current = false
      setStatus(rest.length > 0 ? `${message} ${LEFT_OVER}` : message)
    } catch (error_) {
      setText(current => afterSending(current, sent, sent))
      setError(
        error_ instanceof Error
          ? error_.message
          : 'That couldn’t be added. Try again.',
      )
    }
    setSaving(false)
  }

  return (
    <form onSubmit={add} noValidate className='flex flex-col gap-2'>
      <div className='flex items-end gap-2'>
        <Input
          ref={fieldRef}
          name={fieldId}
          label='Add to the list'
          type='text'
          enterKeyHint='done'
          autoComplete='off'
          autoCapitalize='sentences'
          placeholder='Paper towels, bananas…'
          // Not read-only while adding: a phone hides its keyboard for that,
          // and doesn't bring it back after
          value={text}
          onChange={onChange}
          hideError
          containerClassName='min-w-0 flex-1'
          className='h-11'
        />
        {dictation.supported && (
          <Button
            ref={microphone}
            variant={dictation.listening ? 'primary' : 'secondary'}
            icon={Mic}
            aria-label='Dictate'
            aria-pressed={dictation.listening}
            disabled={saving}
            onClick={dictate}
          />
        )}
        {/* It doesn't wrap, so on a phone the field gives way to "Add all 20" */}
        <Button
          ref={addButton}
          type='submit'
          icon={Plus}
          loading={saving}
          disabled={names.length === 0}
        >
          {names.length > 1 ? `Add all ${names.length}` : 'Add'}
        </Button>
      </div>
      {/* What's written splits into these, typed or said */}
      {names.length > 1 && (
        <div className='flex flex-col gap-1.5'>
          <p
            id={previewId}
            className='text-sm font-semibold text-text-secondary'
          >
            To add
          </p>
          {/* Said to be a list on an iPhone too, where one without markers
              is otherwise just a group, without how many are in it */}
          <ul
            ref={preview}
            role='list'
            aria-labelledby={previewId}
            className='flex flex-wrap gap-2'
          >
            {names.map((name, index) => (
              <li key={name} className='flex max-w-full'>
                {/* What's being added can't be taken out of the add */}
                <button
                  type='button'
                  aria-label={`Don’t add ${name}`}
                  disabled={saving}
                  onClick={() => drop(index)}
                  className='inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-xl bg-tertiary py-1.5 pr-2.5 pl-3.5 text-left text-sm font-medium text-text-primary transition-colors hover:not-disabled:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50'
                >
                  {/* Names can be long without a space, as a link is */}
                  <span className='min-w-0 wrap-anywhere'>{name}</span>
                  <X
                    aria-hidden
                    className='size-4 shrink-0 text-text-secondary'
                  />
                </button>
              </li>
            ))}
          </ul>
          {rest.length > 0 && (
            <p className='text-sm text-text-secondary'>
              {leftForNext(rest.length)}
            </p>
          )}
        </div>
      )}
      <p role='status' className='text-sm text-text-secondary wrap-anywhere'>
        {dictation.listening ? LISTENING : status}
      </p>
      {(error ?? dictation.error) && (
        <Alert tone='error'>{error ?? dictation.error}</Alert>
      )}
    </form>
  )
}

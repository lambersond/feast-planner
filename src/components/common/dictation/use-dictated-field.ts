import { useEffect, useRef } from 'react'
import { useDictation } from './use-dictation'
import { withHeard } from './utils'
import type { DictatedFieldOptions } from './types'

const LISTENING = 'Listening… pause or say “next” between things'

/**
 * Dictation into an add field, as the shopping list's and the pantry's have
 * it. The microphone starts listening, or stops, and what's heard goes after
 * what was written when it started, until the field's changed another way
 * or an add starts. Once an add is done and the form can take focus, it goes
 * back to the microphone after saying things, without opening a phone's
 * keyboard, or to the field after typing, to keep adding. While it listens,
 * the field says so, and why an add couldn't be made shows before what went
 * wrong with dictation.
 */
export function useDictatedField({
  text,
  setText,
  saving,
  fieldRef,
  onStart,
  status,
  error,
}: DictatedFieldOptions) {
  const dictation = useDictation()
  const microphone = useRef<HTMLButtonElement>(null)
  // What was written before dictation started, for it to go after
  const written = useRef('')
  // Which dictation the field follows. Typing or adding stops it following.
  const following = useRef(0)
  // Whether some of what's written was said, for where focus goes after
  const said = useRef(false)
  // Where focus goes once an add is done and the form can take it
  const refocus = useRef<'microphone' | 'field'>(undefined)

  useEffect(() => {
    if (saving || !refocus.current) return
    const button = refocus.current === 'microphone' && microphone.current
    ;(button || fieldRef.current)?.focus()
    refocus.current = undefined
  })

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
    onStart()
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

  /** The person changed what's written to `value`, by typing or otherwise. */
  const changed = (value: string) => {
    stopFollowing()
    // Writing more while an add is sent keeps focus where it is
    if (saving) refocus.current = undefined
    if (!value) said.current = false
    dictation.clearError()
  }

  /**
   * An add starts. After saying things, focus goes back to the microphone
   * once it's done; after typing, back to the field to keep adding.
   */
  const adding = () => {
    stopFollowing()
    dictation.clearError()
    refocus.current = said.current ? 'microphone' : 'field'
  }

  /** What was written was added, said or not. */
  const added = () => {
    said.current = false
  }

  return {
    supported: dictation.supported,
    listening: dictation.listening,
    status: dictation.listening ? LISTENING : status,
    error: error ?? dictation.error,
    microphone,
    dictate,
    changed,
    adding,
    added,
  }
}

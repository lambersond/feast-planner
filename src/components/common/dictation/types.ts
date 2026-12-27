import type { Ref, RefObject } from 'react'

/**
 * What's been heard since dictation started: each part said before a pause,
 * and what's being said now, which can still change.
 */
export type Heard = { final: string[]; interim: string }

/** An add field to dictate into, as the shopping list's and the pantry's. */
export type DictatedFieldOptions = {
  /** What's written in the field. */
  text: string
  setText: (text: string) => void
  /** Whether an add is being sent, which focus waits for. */
  saving: boolean
  fieldRef: RefObject<HTMLInputElement | null>
  /** As it starts listening, for what the last add said to go. */
  onStart: VoidFunction
  /** What the last add said, shown when it isn't listening. */
  status: string
  /** Why the last add couldn't be made, shown before what dictation says. */
  error?: string
}

export type DictateButtonProps = {
  ref: Ref<HTMLButtonElement>
  listening: boolean
  disabled: boolean
  /** Starts listening, or stops. */
  onClick: VoidFunction
}

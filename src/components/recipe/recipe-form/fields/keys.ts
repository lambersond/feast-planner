import type { KeyboardEvent } from 'react'

/**
 * Whether a key is pressed while typing with an input method, as Enter is
 * when it confirms a Japanese or Chinese word, rather than to move on.
 * Safari ends the composition just before that Enter's keydown, which only
 * keyCode 229 then gives away.
 */
export function isComposing({ nativeEvent }: KeyboardEvent) {
  return nativeEvent.isComposing || nativeEvent.keyCode === 229
}

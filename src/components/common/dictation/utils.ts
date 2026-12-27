import { trimEndOf, withSpokenBreaks } from '@/utils/item-names'
import type { Heard } from './types'

/**
 * Dictation goes after what's already written, each part after a comma, with
 * the words said between things, such as "next", written as commas too, and
 * without the full stop Safari can end a part with. Until there's a thing
 * heard, such as when only "next" was said, what's written is as it was, so
 * the comma typed at its end stays to keep what's typed after apart.
 */
export function withHeard(written: string, { final, interim }: Heard) {
  const heard = [...final, interim]
    .map(part => trimEndOf(withSpokenBreaks(part), /[.!?]/))
    .filter(Boolean)
  if (heard.length === 0) return written
  return [trimEndOf(written, /[\s,;]/), ...heard].filter(Boolean).join(', ')
}

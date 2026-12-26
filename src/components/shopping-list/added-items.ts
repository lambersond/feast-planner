import { withSpokenBreaks } from '@/utils/item-names'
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
export function afterSending(current: string, sent: string, kept: string) {
  if (current === sent) return kept
  if (!current.startsWith(sent)) return current
  const since = current.slice(sent.length).replace(/^[\s,;]+/, '')
  return [kept.replace(/[\s,;]+$/, ''), since].filter(Boolean).join(', ')
}

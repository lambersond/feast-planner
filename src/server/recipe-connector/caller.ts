import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
} from '@modelcontextprotocol/server'
import { z } from 'zod'
import { LOG_FIELD_LENGTH } from './constants'
import type { CallerInfo } from './types'

// The parts of a request's envelope the tools read. They come from the
// client, so they're checked here before they're trusted
const envelopeSchema = z.object({
  [CLIENT_CAPABILITIES_META_KEY]: z
    .object({
      elicitation: z
        .object({ url: z.object({}).loose().optional() })
        .loose()
        .optional(),
    })
    .loose()
    .optional(),
  [CLIENT_INFO_META_KEY]: z.object({ name: z.string() }).loose().optional(),
})

/**
 * What the AI app calling a tool declared in this request's envelope: whether
 * it can show a card that opens a link, and its name. It's read on every
 * call, as an app's capabilities can change from one call to the next. An
 * envelope that isn't what the protocol says counts as declaring nothing.
 */
export function callerOf(envelope: unknown): CallerInfo {
  const parsed = envelopeSchema.safeParse(envelope)
  if (!parsed.success) return { canOpenLinks: false, client: '' }
  return {
    canOpenLinks: Boolean(
      parsed.data[CLIENT_CAPABILITIES_META_KEY]?.elicitation?.url,
    ),
    client: (parsed.data[CLIENT_INFO_META_KEY]?.name ?? '').slice(
      0,
      LOG_FIELD_LENGTH,
    ),
  }
}

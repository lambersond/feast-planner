import { z } from 'zod'
import {
  LOG_FIELD_LENGTH,
  MAX_META_KEYS,
  SDK_MESSAGE_LENGTH,
} from './constants'
import type { CallLog, RequestLog } from './types'
import type { ProtocolEra, SdkLogger } from '@modelcontextprotocol/server'

// The recipe checker's log while it's tested. Lines are written as warnings,
// which the lint rules allow and Vercel shows as errors: find them by the
// prefix. They hold header values, counts and key names, never recipe text,
// ingredient names, `_meta` values or error messages, which can quote the
// request

const PREFIX = '[recipe-connector]'

// The SDK refuses a tool's arguments in a result whose text starts so
const REFUSED_ARGUMENTS = 'Input validation error'

// The SDK names why it rejected a request in parentheses, before the colon
// that starts its message, which can quote the request: "Rejected inbound
// request (name-header-missing): …"
const REJECTION_CODE = /^[^:(]*\(([a-z-]+)\):/

const toolAnswerSchema = z.object({
  result: z.object({
    isError: z.literal(true),
    content: z.array(z.object({ text: z.string() })),
  }),
})

function writeLine(fields: Record<string, unknown>) {
  console.warn(PREFIX, JSON.stringify(fields))
}

/** A value from the request, cut short for the log. */
const cut = (value: string) => value.slice(0, LOG_FIELD_LENGTH)

function headerOf(request: Request, name: string) {
  const value = request.headers.get(name)
  return value === null ? undefined : cut(value)
}

const eraOf = (version: string | null): ProtocolEra =>
  version?.startsWith('2026-') ? 'modern' : 'legacy'

function originOf(request: Request) {
  const origin = request.headers.get('origin')
  if (origin === null) return
  try {
    return cut(new URL(origin).hostname || origin)
  } catch {
    return cut(origin)
  }
}

// Whether a tool refused the arguments it was sent. Only tools/call answers
// in JSON are read: legacy calls answer as a stream, which isn't
async function refusedArguments(request: Request, response: Response) {
  if (request.headers.get('mcp-method') !== 'tools/call') return false
  if (!response.headers.get('content-type')?.startsWith('application/json')) {
    return false
  }
  try {
    const answer = toolAnswerSchema.safeParse(await response.clone().json())
    return (
      answer.success &&
      answer.data.result.content.some(({ text }) =>
        text.startsWith(REFUSED_ARGUMENTS),
      )
    )
  } catch {
    return false
  }
}

// The prefix of the `_meta` keys the protocol reserves for itself
const RESERVED_META = 'io.modelcontextprotocol/'

/**
 * The names of the extra keys an AI app sent in a request's `_meta`, never
 * their values, which can say who and where the person is.
 */
export function metaKeysOf(meta?: object): string[] {
  return Object.keys(meta ?? {})
    .filter(key => !key.startsWith(RESERVED_META))
    .slice(0, MAX_META_KEYS)
    .map(key => cut(key))
}

/** Logs one request: what it asked for, who sent it and how it was answered. */
export async function logRequest(
  request: Request,
  response: Response,
  startedAt: number,
) {
  const length = request.headers.get('content-length')
  const line: RequestLog = {
    status: response.status,
    method: headerOf(request, 'mcp-method'),
    name: headerOf(request, 'mcp-name'),
    era: eraOf(request.headers.get('mcp-protocol-version')),
    ms: Math.round(performance.now() - startedAt),
    bytes: length === null ? undefined : Number(length),
    ua: headerOf(request, 'user-agent'),
    origin: response.status === 403 ? originOf(request) : undefined,
    validation: (await refusedArguments(request, response)) || undefined,
  }
  writeLine({ line: 'req', ...line })
}

/** Logs how one tool call ended. */
export function logCall(call: CallLog) {
  writeLine({ line: 'call', ...call })
}

/** Logs an error the SDK reports: its name and code, never its message. */
export function reportError(error: Error) {
  const code = REJECTION_CODE.exec(error.message)?.[1]
  writeLine({
    line: 'error',
    name: cut(error.name),
    code: code && cut(code),
  })
}

/** The SDK's diagnostics: its warnings, which are about its configuration. */
export const sdkLogger: SdkLogger = {
  warn: (message: unknown) =>
    writeLine({
      line: 'sdk',
      message: String(message).slice(0, SDK_MESSAGE_LENGTH),
    }),
}

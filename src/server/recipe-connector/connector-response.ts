import 'server-only'
import {
  createMcpHandler,
  INVALID_REQUEST,
  isJsonContentType,
  originValidationResponse,
  readRequestBody,
} from '@modelcontextprotocol/server'
import { buildServer } from './build-server'
import { ALLOWED_ORIGINS, MAX_REQUEST_BYTES } from './constants'
import { logRequest, reportError, sdkLogger } from './log'

// Serves both protocol eras: 2026-07-28 in JSON, and the 2025 handshake
// statelessly, as a stream. The SDK reads the body itself, under the limit,
// so it's never parsed first
const handler = createMcpHandler(buildServer, {
  legacy: 'stateless',
  maxRequestBodySize: MAX_REQUEST_BYTES,
  onerror: reportError,
  logger: sdkLogger,
})

// Off unless the switch is exactly "on", read on every request
const isOn = () => process.env.RECIPE_CONNECTOR?.trim() === 'on'

// One message per request. A JSON-RPC batch, an array of up to 100
// messages, would run that many tool calls past the per-IP rate limit:
// 2026-07-28 refuses batches and 2025-11-25 dropped them, but the SDK still
// serves them on the 2025 handshake. The body is read from a copy, under the
// same limit, so the SDK still reads the request itself and answers the rest
async function isBatch(request: Request) {
  if (!isJsonContentType(request.headers.get('content-type'))) return false
  try {
    const body = await readRequestBody(request.clone(), MAX_REQUEST_BYTES)
    return !body.tooLarge && body.text.trimStart().startsWith('[')
  } catch {
    // A body that broke off: the SDK finds it unreadable too, and says so
    return false
  }
}

// JSON-RPC's Invalid Request, with the null id it gives a request it can't
// answer by id
const BATCH_REFUSED = `{"jsonrpc":"2.0","id":null,"error":{"code":${INVALID_REQUEST},"message":"Invalid Request: send one message per request, not a batch"}}`

async function batchRefusal(request: Request) {
  if (await isBatch(request)) {
    return new Response(BATCH_REFUSED, {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}

/**
 * Answers a request to the recipe checker people add to their own AI
 * assistant (MCP). It calls no AI and keeps nothing.
 */
export async function connectorResponse(request: Request): Promise<Response> {
  if (!isOn()) return new Response(undefined, { status: 404 })

  const startedAt = performance.now()
  // AI apps call from their servers and send no Origin; any web page does
  const response =
    originValidationResponse(request, ALLOWED_ORIGINS) ??
    (await batchRefusal(request)) ??
    (await handler.fetch(request))
  await logRequest(request, response, startedAt)
  return response
}

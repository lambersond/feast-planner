// AI Gateway answers these when the account can't use the model: no key or
// a wrong one, no credits, or a model its plan doesn't include
const NO_ACCESS = new Set([401, 402, 403])

// What a failed AI call threw, and what that wrapped: retries keep each
// attempt's error, and gateway errors keep the provider's response
function* causesOf(error: unknown, depth = 0): Generator<unknown> {
  if (!error || typeof error !== 'object' || depth > 4) return
  yield error
  const { cause, lastError } = error as { cause?: unknown; lastError?: unknown }
  yield* causesOf(lastError, depth + 1)
  yield* causesOf(cause, depth + 1)
}

// generateText swaps the gateway's error for a missing or wrong key for one
// without its 401: it keeps only the name, or in production is a plain
// GatewayError that says the call was unauthenticated
const isUnauthenticated = (name: unknown, message: unknown) =>
  name === 'GatewayAuthenticationError' ||
  (name === 'GatewayError' &&
    typeof message === 'string' &&
    message.startsWith('Unauthenticated'))

/**
 * Whether AI Gateway turned the call away because of how it's set up, not
 * for the moment: the account can't use the model, or there's no such
 * model. Trying again won't help until the model or the account changes.
 */
export function isAiAccessError(error: unknown) {
  return [...causesOf(error)].some(each => {
    const { statusCode, name, message } = each as {
      statusCode?: unknown
      name?: unknown
      message?: unknown
    }
    return (
      (typeof statusCode === 'number' && NO_ACCESS.has(statusCode)) ||
      name === 'GatewayModelNotFoundError' ||
      isUnauthenticated(name, message)
    )
  })
}

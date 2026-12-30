import 'server-only'

// AI Gateway answers these when the account can't use the model: no key or
// a wrong one, no credits, a model its plan doesn't include, or a routing
// rule that turns the request away
const NO_ACCESS = new Set([401, 402, 403])

// What AI Gateway throws when no AI company that serves the model can take
// the request as it's asked, such as one that only goes to companies that
// don't train on it, as receipts are. Its 424 says not to try again.
const NO_PROVIDER = 'GatewayFailedDependencyError'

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
 * for the moment: the account can't use the model, there's no such model,
 * or no AI company serves it as the call asks. Trying again won't help
 * until the model or the account changes.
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
      name === NO_PROVIDER ||
      isUnauthenticated(name, message)
    )
  })
}

/**
 * What a failed AI call logs, never the error itself: an AI Gateway error
 * keeps the provider's, which has the request, photos, recipe and all, and
 * an answer that didn't fit keeps it whole, which could hold a card number.
 * Only its name, status and message.
 */
export function loggedAiError(error: unknown) {
  const { name, statusCode, message } = (error ?? {}) as {
    name?: unknown
    statusCode?: unknown
    message?: unknown
  }
  return { name, statusCode, message }
}

/** @jest-environment node */
import { isAiAccessError } from './ai-errors'

jest.mock('server-only', () => ({}))

// Shaped like the AI SDK's and AI Gateway's errors
const failure = (fields: Record<string, unknown>, message = 'Failed') =>
  Object.assign(new Error(message), fields)

describe('server/ai/ai-errors', () => {
  it.each([
    // As generateText passes it on, without the gateway's 401
    ['a missing or wrong key', { name: 'GatewayAuthenticationError' }],
    [
      'a missing or wrong key, in production',
      {
        name: 'GatewayError',
        message:
          'Unauthenticated. Configure AI_GATEWAY_API_KEY or use a provider module.',
      },
    ],
    ['no credits left', { name: 'GatewayResponseError', statusCode: 402 }],
    [
      'a model the plan does not include',
      { name: 'GatewayInternalServerError', statusCode: 403 },
    ],
    [
      'a model that does not exist',
      { name: 'GatewayModelNotFoundError', statusCode: 404 },
    ],
    [
      'no AI company serving the model that takes the request as asked',
      { name: 'GatewayFailedDependencyError', statusCode: 424 },
    ],
  ])('knows the account can’t use the model: %s', (_, fields) => {
    expect(isAiAccessError(failure(fields))).toBe(true)
  })

  it('looks through what an error wraps, and through retries', () => {
    const turnedAway = failure({ name: 'AI_APICallError', statusCode: 403 })

    expect(
      isAiAccessError(failure({ name: 'GatewayError' }, 'Gateway failed')),
    ).toBe(false)
    expect(isAiAccessError(new Error('Failed', { cause: turnedAway }))).toBe(
      true,
    )
    expect(
      isAiAccessError(
        failure({ name: 'AI_RetryError', lastError: turnedAway }),
      ),
    ).toBe(true)
  })

  it.each([
    ['a timeout', failure({ name: 'TimeoutError' })],
    [
      'a rate limit',
      failure({ name: 'GatewayRateLimitError', statusCode: 429 }),
    ],
    [
      'an outage',
      failure({ name: 'GatewayInternalServerError', statusCode: 500 }),
    ],
    [
      'a bad request',
      failure({ name: 'GatewayInvalidRequestError', statusCode: 400 }),
    ],
    ['something that isn’t an error', 'Failed'],
    ['nothing', undefined],
  ])('leaves %s to try again', (_, error) => {
    expect(isAiAccessError(error)).toBe(false)
  })
})

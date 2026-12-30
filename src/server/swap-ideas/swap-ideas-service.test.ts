/** @jest-environment node */
import { generateText } from 'ai'
import { ideasKey, sentOf } from './ideas'
import { deleteOldIdeas, findIdeas, keepIdeas } from './swap-ideas-repository'
import { deleteOldSwapIdeas, swapIdeasFor } from './swap-ideas-service'
import { startAiRead } from '@/server/ai/ai-reads'
import { aiModel } from '@/server/ai/models'
import type { RawIdeas } from './types'
import type { SwapIdeasRequest } from '@/schemas/types'

jest.mock('server-only', () => ({}))
// The real SDK is an ES module and would call the AI Gateway
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn(options => options) },
}))
jest.mock('./swap-ideas-repository', () => ({
  findIdeas: jest.fn(),
  keepIdeas: jest.fn(),
  deleteOldIdeas: jest.fn(),
}))
// Only the limits and the model, so AI Gateway's errors are read as they are
jest.mock('@/server/ai/ai-reads', () => ({ startAiRead: jest.fn() }))
jest.mock('@/server/ai/models', () => ({ aiModel: jest.fn() }))

const generate = jest.mocked(generateText)

const NOW = new Date('2026-12-30T12:00:00.000Z')
const NINETY_DAYS_AGO = new Date('2026-10-01T12:00:00.000Z')
const MODEL = 'test/swap-ideas-model'
const RECIPE = {
  title: 'Chili',
  ingredients: [
    { quantity: '1 lb', name: 'ground beef' },
    { quantity: '1', name: 'onion, diced' },
  ],
}
// As the page asks, naming the lines it has
const ASK: SwapIdeasRequest = {
  goal: 'healthier',
  names: ['ground beef', 'onion, diced'],
}
const KEY = ideasKey(sentOf(RECIPE), ASK)

// AI's answer: one idea to show, and the line's own food, which isn't
const ANSWER: RawIdeas = {
  ideas: [
    {
      line: 1,
      use: 'ground turkey',
      reason: 'less-saturated-fat',
      how: 'same-amount',
    },
    {
      line: 1,
      use: 'Ground beef',
      reason: 'less-saturated-fat',
      how: 'same-amount',
    },
  ],
}
const SHOWN = {
  ideas: [
    {
      line: 0,
      use: 'Ground turkey',
      reason: 'less-saturated-fat',
      how: 'same-amount',
      insteadOf: 'ground beef',
    },
  ],
  cut: false,
}

// The recipe's words, which a log must never have
const WORDS = 'ground beef'

// As AI Gateway answers for a model the account's plan doesn't include,
// keeping the provider's error, which has the request, recipe and all
const TURNED_AWAY = Object.assign(
  new Error('Free tier users do not have access to this model.'),
  {
    name: 'GatewayInternalServerError',
    statusCode: 403,
    cause: { requestBodyValues: { prompt: WORDS } },
  },
)

// Everything console.error was given, as one string
const logs = () => JSON.stringify(jest.mocked(console.error).mock.calls)

beforeEach(() => {
  jest.useFakeTimers({ now: NOW })
  jest.mocked(findIdeas).mockResolvedValue(undefined as never)
  jest.mocked(aiModel).mockReturnValue(MODEL)
  jest.mocked(startAiRead).mockResolvedValue('ok')
  generate.mockResolvedValue({ output: ANSWER } as never)
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  jest.useRealTimers()
})

describe('server/swap-ideas/swap-ideas-service', () => {
  describe('swapIdeasFor', () => {
    it('gives the answer kept for the same ask about the same words, checked, without counting or asking AI, even with AI off', async () => {
      jest.mocked(aiModel).mockReturnValue(undefined as never)
      jest.mocked(findIdeas).mockResolvedValue(ANSWER)

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual(SHOWN)

      expect(findIdeas).toHaveBeenCalledWith(KEY, NINETY_DAYS_AGO)
      expect(startAiRead).not.toHaveBeenCalled()
      expect(generate).not.toHaveBeenCalled()
      expect(keepIdeas).not.toHaveBeenCalled()
    })

    it('asks AI again when a kept answer no longer fits the answer’s shape', async () => {
      jest.mocked(findIdeas).mockResolvedValue({
        ideas: [{ line: 1, use: 'Ground turkey', reason: 'low-fat' }],
      })

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual(SHOWN)
      expect(generate).toHaveBeenCalledTimes(1)
    })

    it('asks AI with the model, counted as a swap ask, keeping its answer under the key and giving it checked', async () => {
      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual(SHOWN)

      expect(startAiRead).toHaveBeenCalledWith(7, 'SWAP_IDEAS')
      expect(generate).toHaveBeenCalledWith(
        expect.objectContaining({ model: MODEL }),
      )
      expect(keepIdeas).toHaveBeenCalledWith(KEY, ANSWER)
    })

    it('keeps an answer with no ideas, so the same ask isn’t sent again', async () => {
      generate.mockResolvedValue({ output: { ideas: [] } } as never)

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual({
        ideas: [],
        cut: false,
      })
      expect(keepIdeas).toHaveBeenCalledWith(KEY, { ideas: [] })
    })

    it('isn’t offered until a model is chosen, counting nothing', async () => {
      jest.mocked(aiModel).mockReturnValue(undefined as never)

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual({
        error: 'AI_UNAVAILABLE',
        message: 'Swap ideas aren’t turned on yet.',
      })
      expect(startAiRead).not.toHaveBeenCalled()
      expect(generate).not.toHaveBeenCalled()
    })

    it.each([
      [
        'limit',
        {
          error: 'AI_LIMIT',
          message:
            'Swap ideas are limited to 30 a day for each person, and you’ve reached that today. Try again tomorrow.',
        },
      ],
      [
        'paused',
        {
          error: 'AI_UNAVAILABLE',
          message: 'Swap ideas are paused for today. Try again tomorrow.',
        },
      ],
    ] as const)(
      'asks nothing when the limits answer %s',
      async (start, result) => {
        jest.mocked(startAiRead).mockResolvedValue(start)

        await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual(result)
        expect(generate).not.toHaveBeenCalled()
        expect(keepIdeas).not.toHaveBeenCalled()
      },
    )

    it('asks to try again when the answer doesn’t fit, keeping nothing and logging none of it', async () => {
      // As generateText throws it, with the whole answer in its text and in
      // what it wraps
      const answer = JSON.stringify({ ideas: [{ use: WORDS }] })
      generate.mockRejectedValue(
        Object.assign(
          new Error('No object generated: response did not match schema.'),
          {
            name: 'AI_NoObjectGeneratedError',
            text: answer,
            cause: new Error(`Type validation failed: Value: ${answer}.`),
          },
        ),
      )

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual({
        error: 'AI_FAILED',
        message: 'Feast Planner couldn’t get swap ideas just now. Try again.',
      })
      expect(keepIdeas).not.toHaveBeenCalled()
      expect(console.error).toHaveBeenCalledWith(
        'Asking for swap ideas failed',
        {
          name: 'AI_NoObjectGeneratedError',
          statusCode: undefined,
          message: 'No object generated: response did not match schema.',
        },
      )
      expect(logs()).not.toContain(WORDS)
    })

    it('doesn’t ask to try again when AI Gateway turns the model away, logging what to check without the request', async () => {
      generate.mockRejectedValue(TURNED_AWAY)

      await expect(swapIdeasFor(7, RECIPE, ASK)).resolves.toEqual({
        error: 'AI_UNAVAILABLE',
        message: 'Swap ideas aren’t available right now.',
      })
      expect(keepIdeas).not.toHaveBeenCalled()
      expect(console.error).toHaveBeenCalledWith(
        'AI Gateway turned away swap ideas: check RECIPE_AI_MODEL and the AI Gateway account',
        {
          name: 'GatewayInternalServerError',
          statusCode: 403,
          message: 'Free tier users do not have access to this model.',
        },
      )
      expect(logs()).not.toContain(WORDS)
    })

    it('says the recipe changed when another line is where the one asked about was, reading nothing', async () => {
      // The page still has the sour cream that was removed above the onion
      await expect(
        swapIdeasFor(7, RECIPE, {
          goal: 'other',
          line: 1,
          names: ['sour cream'],
        }),
      ).resolves.toEqual({
        error: 'CHANGED',
        message: 'This recipe has changed. Refresh the page, then try again.',
      })
      expect(findIdeas).not.toHaveBeenCalled()
      expect(startAiRead).not.toHaveBeenCalled()
    })
  })

  describe('deleteOldSwapIdeas', () => {
    it('deletes the answers kept over 90 days ago, giving how many', async () => {
      jest.mocked(deleteOldIdeas).mockResolvedValue(3)

      await expect(deleteOldSwapIdeas(NOW)).resolves.toEqual({ deleted: 3 })
      expect(deleteOldIdeas).toHaveBeenCalledWith(NINETY_DAYS_AGO)
    })
  })
})

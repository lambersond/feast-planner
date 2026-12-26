/** @jest-environment node */
import { readReceiptFor } from './read-receipt'
import { readReceiptFromPhotos } from './receipt-reader'
import { AI_READS_PER_DAY } from '@/constants'
import { startAiRead } from '@/server/ai/ai-reads'

jest.mock('server-only', () => ({}))
jest.mock('./receipt-reader', () => ({ readReceiptFromPhotos: jest.fn() }))
// Only the limits, so the real models and AI Gateway's errors are read
jest.mock('@/server/ai/ai-reads', () => ({ startAiRead: jest.fn() }))

const read = jest.mocked(readReceiptFromPhotos)

const PHOTOS = [{ type: 'image/jpeg' as const, data: '/9j/receipt' }]
const PHOTO_MODEL = 'anthropic/claude-sonnet-5.5'
const READ = { items: [{ name: 'Whole milk', unsure: false }], more: false }
// A made-up card number, as a receipt prints it
const CARD = '4111 1111 1111 1111'

// As AI Gateway answers for a model the account's plan doesn't include,
// keeping the provider's error, which has the request, photos and all
const TURNED_AWAY = Object.assign(
  new Error('Free tier users do not have access to this model.'),
  {
    name: 'GatewayInternalServerError',
    statusCode: 403,
    cause: { requestBodyValues: { photos: PHOTOS } },
  },
)

// Everything console.error was given, as one string
const logs = () => JSON.stringify(jest.mocked(console.error).mock.calls)

beforeEach(() => {
  process.env.RECIPE_PHOTO_MODEL = PHOTO_MODEL
  jest.mocked(startAiRead).mockResolvedValue('ok')
  read.mockResolvedValue(READ)
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  delete process.env.RECIPE_PHOTO_MODEL
})

describe('server/pantry/read-receipt', () => {
  // Which model each setting gives is tested in server/ai/models
  it('reads the photos with the photo model, counting the read', async () => {
    await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual(READ)

    expect(read).toHaveBeenCalledWith(PHOTOS, PHOTO_MODEL)
    expect(startAiRead).toHaveBeenCalledWith(7)
  })

  it('isn’t offered until a model is chosen, counting nothing', async () => {
    delete process.env.RECIPE_PHOTO_MODEL

    await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual({
      error: 'AI_UNAVAILABLE',
      message: 'Reading receipts isn’t turned on yet.',
    })
    expect(startAiRead).not.toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
  })

  it.each([
    [
      'limit',
      {
        error: 'AI_LIMIT',
        message: `AI reads up to ${AI_READS_PER_DAY} pages, photos and receipts a day for each person, and you’ve reached that today. Try again tomorrow, or type what you bought.`,
      },
    ],
    [
      'paused',
      {
        error: 'AI_UNAVAILABLE',
        message:
          'Reading receipts is paused for today. Try again tomorrow, or type what you bought.',
      },
    ],
  ] as const)(
    'reads nothing when the limits answer %s',
    async (start, result) => {
      jest.mocked(startAiRead).mockResolvedValue(start)

      await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual(result)
      expect(read).not.toHaveBeenCalled()
    },
  )

  it.each([
    [
      'show no receipt',
      undefined,
      {
        error: 'NOT_A_RECEIPT',
        message:
          'That doesn’t look like a receipt. Try a photo of the whole receipt, flat and in good light.',
      },
    ],
    [
      'show no food',
      { items: [], more: false },
      {
        error: 'NO_FOOD',
        message:
          'No food or drink found on that receipt. If there is some, try a closer, sharper photo.',
      },
    ],
  ])('says when the photos %s, counting the read', async (_, found, result) => {
    read.mockResolvedValue(found)

    await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual(result)
    expect(startAiRead).toHaveBeenCalledWith(7)
  })

  it('doesn’t ask to try again when AI Gateway turns the model away, logging what to check without the request', async () => {
    read.mockRejectedValue(TURNED_AWAY)

    await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual({
      error: 'AI_UNAVAILABLE',
      message: 'Reading receipts isn’t available right now.',
    })
    expect(console.error).toHaveBeenCalledWith(
      'AI Gateway turned away reading a receipt: check RECIPE_PHOTO_MODEL (or RECIPE_AI_MODEL) and the AI Gateway account',
      {
        name: 'GatewayInternalServerError',
        statusCode: 403,
        message: 'Free tier users do not have access to this model.',
      },
    )
    expect(logs()).not.toContain('/9j/receipt')
  })

  it('asks to try again when the answer doesn’t fit, logging none of it', async () => {
    // As generateText throws it, with the whole answer in its text and in
    // what it wraps
    const answer = JSON.stringify({
      isReceipt: true,
      items: [{ name: `VISA ${CARD}` }],
    })
    read.mockRejectedValue(
      Object.assign(
        new Error('No object generated: response did not match schema.'),
        {
          name: 'AI_NoObjectGeneratedError',
          text: answer,
          cause: new Error(`Type validation failed: Value: ${answer}.`),
        },
      ),
    )

    await expect(readReceiptFor(7, PHOTOS)).resolves.toEqual({
      error: 'AI_FAILED',
      message: 'Feast Planner couldn’t read the receipt just now. Try again.',
    })
    expect(console.error).toHaveBeenCalledWith('Reading a receipt failed', {
      name: 'AI_NoObjectGeneratedError',
      statusCode: undefined,
      message: 'No object generated: response did not match schema.',
    })
    expect(logs()).not.toContain(CARD)
  })
})

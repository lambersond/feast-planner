/** @jest-environment node */
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { POST } from './route'
import { readReceiptFor } from '@/server/pantry'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@/server/pantry', () => ({ readReceiptFor: jest.fn() }))

const readReceipt = jest.mocked(readReceiptFor)

// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const JPEG = { type: 'image/jpeg', data: '/9j/4AAQSkZJRg' }

// As the pantry page sends it, from Feast Planner itself
function post(body: string, site = 'same-origin') {
  return POST(
    new NextRequest('http://localhost/api/pantry/receipt', {
      method: 'POST',
      body,
      headers: { 'sec-fetch-site': site },
    }),
    {},
  )
}

const photos = JSON.stringify({ photos: [JPEG] })

beforeEach(() => {
  signIn(7)
})

describe('app/api/pantry/receipt', () => {
  it('reads the food on the receipt for the person, to tick what to keep', async () => {
    const read = {
      items: [
        { name: 'Whole milk', unsure: false },
        { name: 'Leeks', unsure: true },
      ],
      more: true,
    }
    readReceipt.mockResolvedValue(read)

    const response = await post(photos)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(read)
    expect(readReceipt).toHaveBeenCalledWith(7, [JPEG])
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await post(photos)

    expect(response.status).toBe(401)
    expect(readReceipt).not.toHaveBeenCalled()
  })

  it('turns away a read sent from another site', async () => {
    const response = await post(photos, 'cross-site')

    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toEqual({
      error: 'CROSS_SITE',
      message: 'Receipts can only be read from Feast Planner.',
    })
    expect(readReceipt).not.toHaveBeenCalled()
  })

  // The other photo rules are tested on the recipe photo route, which shares them
  it('asks for a photo of the receipt when what came isn’t photos at all', async () => {
    const response = await post('not json')

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_PHOTO',
      message: 'Add a photo of the receipt.',
    })
    expect(readReceipt).not.toHaveBeenCalled()
  })

  it.each([
    ['NOT_A_RECEIPT', 422],
    ['NO_FOOD', 422],
    ['AI_LIMIT', 429],
    ['AI_FAILED', 502],
    ['AI_UNAVAILABLE', 503],
  ] as const)('says why it read nothing: %s is %i', async (error, status) => {
    readReceipt.mockResolvedValue({ error, message: 'Why.' })

    const response = await post(photos)

    expect(response.status).toBe(status)
    await expect(response.json()).resolves.toEqual({ error, message: 'Why.' })
  })
})

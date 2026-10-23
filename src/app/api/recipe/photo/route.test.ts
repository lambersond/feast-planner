/** @jest-environment node */
import { put } from '@vercel/blob'
import { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import sharp from 'sharp'
import { POST } from './route'
import { RECIPE_PHOTO_LIMITS } from '@/constants'
import * as repository from '@/server/recipe-image/image-repository'

jest.mock('next-auth/jwt', () => ({ getToken: jest.fn() }))
jest.mock('@vercel/blob', () => ({ put: jest.fn(), del: jest.fn() }))
jest.mock('@vercel/functions', () => ({
  dangerouslyDeleteBySrcImage: jest.fn(),
}))
jest.mock('@/server/recipe-image/image-repository', () => ({
  reserveImage: jest.fn(),
  recordStored: jest.fn(),
  markDeleted: jest.fn(),
  countUploads: jest.fn(),
  countAllUploads: jest.fn(),
  countKept: jest.fn(),
  sumKeptBytes: jest.fn(),
}))

const repo = jest.mocked(repository)

// getToken resolves to null when nobody is signed in
const signIn = (id?: number) =>
  jest.mocked(getToken).mockResolvedValue((id ? { id } : undefined) as never)

const STORED =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/photo-Xy7Qe2.jpg'

let jpeg: Uint8Array<ArrayBuffer>

// As the form sends it: the JPEG's bytes, from Feast Planner itself
function request(
  body: Uint8Array<ArrayBuffer>,
  headers: Record<string, string> = {},
) {
  return new NextRequest('http://localhost/api/recipe/photo', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'image/jpeg',
      'sec-fetch-site': 'same-origin',
      ...headers,
    },
  })
}

const post = (
  body: Uint8Array<ArrayBuffer>,
  headers?: Record<string, string>,
) => POST(request(body, headers), {} as never)

beforeAll(async () => {
  jpeg = new Uint8Array(
    await sharp({
      create: { width: 30, height: 20, channels: 3, background: '#c33' },
    })
      .jpeg()
      .toBuffer(),
  )
})

beforeEach(() => {
  signIn(7)
  process.env.BLOB_STORE_ID = 'store_abc123'
  // As a .env might have it
  delete process.env.BLOB_READ_WRITE_TOKEN
  repo.reserveImage.mockImplementation(async (_userId, _bytes, refuse) => {
    const refused = await refuse({} as never)
    return refused ? { refused } : { id: 9 }
  })
  repo.countUploads.mockResolvedValue(0)
  repo.countAllUploads.mockResolvedValue(0)
  repo.countKept.mockResolvedValue(0)
  repo.sumKeptBytes.mockResolvedValue(0)
  jest.mocked(put).mockResolvedValue({ url: STORED } as never)
})

afterEach(() => {
  delete process.env.BLOB_STORE_ID
  delete process.env.BLOB_READ_WRITE_TOKEN
})

describe('POST /api/recipe/photo', () => {
  it('keeps the photo for the person and gives its address', async () => {
    const response = await post(jpeg)

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toEqual({ url: STORED })
    expect(repo.reserveImage).toHaveBeenCalledWith(
      7,
      jpeg.length,
      expect.any(Function),
    )
    expect(repo.recordStored).toHaveBeenCalledWith(
      9,
      STORED,
      expect.any(Number),
    )
  })

  it('takes a photo from a browser too old to say where it was sent from', async () => {
    const response = await POST(
      new NextRequest('http://localhost/api/recipe/photo', {
        method: 'POST',
        body: jpeg,
      }),
      {} as never,
    )

    expect(response.status).toBe(201)
  })

  it('needs someone signed in', async () => {
    signIn()

    const response = await post(jpeg)

    expect(response.status).toBe(401)
    expect(put).not.toHaveBeenCalled()
  })

  it.each(['cross-site', 'same-site', 'none'])(
    'turns away a photo sent from elsewhere (%s)',
    async site => {
      const response = await post(jpeg, { 'sec-fetch-site': site })

      expect(response.status).toBe(403)
      expect(put).not.toHaveBeenCalled()
    },
  )

  it('turns away a photo that says it’s too big, without reading it', async () => {
    const req = request(jpeg, {
      'content-length': String(RECIPE_PHOTO_LIMITS.bytes + 1),
    })
    const reading = jest.spyOn(req, 'arrayBuffer')

    const response = await POST(req, {} as never)

    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toEqual({
      error: 'PHOTO_TOO_BIG',
      message: 'That photo is too big. Try another.',
    })
    expect(reading).not.toHaveBeenCalled()
  })

  it('turns away a photo that turns out too big once read', async () => {
    const big = new Uint8Array(RECIPE_PHOTO_LIMITS.bytes + 1)
    big.set(jpeg)

    const response = await post(big)

    expect(response.status).toBe(413)
    expect(put).not.toHaveBeenCalled()
  })

  it('turns away a file that isn’t a photo', async () => {
    const response = await post(new TextEncoder().encode('<svg></svg>'))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_PHOTO',
      message: 'That photo couldn’t be read. Try another.',
    })
  })

  it('says when the person has added as many photos as they can', async () => {
    repo.countUploads.mockResolvedValue(RECIPE_PHOTO_LIMITS.perDay)

    const response = await post(jpeg)

    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toEqual({
      error: 'PHOTO_LIMIT',
      message: `You can add up to ${RECIPE_PHOTO_LIMITS.perDay} photos a day. Try again tomorrow.`,
    })
  })

  it('says photos can’t be added when there’s no Blob store', async () => {
    delete process.env.BLOB_STORE_ID

    const response = await post(jpeg)

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      error: 'PHOTOS_UNAVAILABLE',
      message: 'Photos can’t be added right now.',
    })
  })
})

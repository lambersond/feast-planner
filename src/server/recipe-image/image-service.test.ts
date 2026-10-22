/** @jest-environment node */
import { del, put } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import sharp from 'sharp'
import * as repository from './image-repository'
import { addPhoto, deletePhotos, deleteUnusedPhotos } from './image-service'
import { RECIPE_PHOTO_LIMITS as LIMITS } from '@/constants'

jest.mock('server-only', () => ({}))
jest.mock('@vercel/blob', () => ({ put: jest.fn(), del: jest.fn() }))
jest.mock('@vercel/functions', () => ({
  dangerouslyDeleteBySrcImage: jest.fn(),
}))
jest.mock('./image-repository', () => ({
  createImage: jest.fn(),
  countUploads: jest.fn(),
  countAllUploads: jest.fn(),
  countKept: jest.fn(),
  sumKeptBytes: jest.fn(),
  findByUrl: jest.fn(),
  findOnRecipe: jest.fn(),
  findUnused: jest.fn(),
  markDeleted: jest.fn(),
}))

const repo = jest.mocked(repository)

const STORED =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/photo-Xy7Qe2.jpg'
const DAY_MS = 86_400_000

// A photo as a phone takes it, with the phone and where it was taken
async function phonePhoto({ width = 64, height = 48, orientation = 1 } = {}) {
  const photo = await sharp({
    create: { width, height, channels: 3, background: '#c33' },
  })
    .withMetadata({ orientation })
    .withExif({
      IFD0: { Make: 'TestPhone', Model: 'X' },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '40/1 26/1 46/1',
        GPSLongitudeRef: 'W',
        GPSLongitude: '79/1 58/1 56/1',
      },
    })
    .jpeg()
    .toBuffer()
  return new Uint8Array(photo)
}

// What was put in the Blob store
function storedPhoto() {
  const [, body] = jest.mocked(put).mock.calls.at(-1) ?? []
  return body as Buffer
}

beforeEach(() => {
  process.env.BLOB_STORE_ID = 'store_abc123'
  repo.countUploads.mockResolvedValue(0)
  repo.countAllUploads.mockResolvedValue(0)
  repo.countKept.mockResolvedValue(0)
  repo.sumKeptBytes.mockResolvedValue(0)
  jest.mocked(put).mockResolvedValue({ url: STORED } as never)
  jest.mocked(del).mockResolvedValue()
  jest.mocked(dangerouslyDeleteBySrcImage).mockResolvedValue()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  delete process.env.BLOB_STORE_ID
  delete process.env.BLOB_READ_WRITE_TOKEN
})

describe('server/recipe-image/image-service', () => {
  describe('addPhoto', () => {
    it('keeps the photo in Blob under a name that says nothing about it, waiting for its recipe', async () => {
      await expect(addPhoto(7, await phonePhoto())).resolves.toEqual({
        url: STORED,
      })

      expect(put).toHaveBeenCalledWith(
        'recipe-photos/photo.jpg',
        expect.any(Buffer),
        { access: 'public', addRandomSuffix: true, contentType: 'image/jpeg' },
      )
      expect(repo.createImage).toHaveBeenCalledWith(
        7,
        STORED,
        storedPhoto().length,
      )
    })

    it('keeps a fresh copy without the phone or where and when it was taken', async () => {
      const photo = await phonePhoto()
      const taken = await sharp(photo).metadata()
      expect(taken.exif).toBeDefined()

      await addPhoto(7, photo)

      const kept = await sharp(storedPhoto()).metadata()
      expect(kept).toMatchObject({ format: 'jpeg', width: 64, height: 48 })
      expect(kept.exif).toBeUndefined()
    })

    it('turns a photo taken sideways the right way up', async () => {
      // How a phone held upright marks a photo its camera took sideways
      await addPhoto(7, await phonePhoto({ orientation: 6 }))

      await expect(sharp(storedPhoto()).metadata()).resolves.toMatchObject({
        width: 48,
        height: 64,
      })
    })

    it('makes a photo bigger than 1600 px smaller', async () => {
      await addPhoto(7, await phonePhoto({ width: 2000, height: 1000 }))

      await expect(sharp(storedPhoto()).metadata()).resolves.toMatchObject({
        width: 1600,
        height: 800,
      })
    })

    it('can be set up with a read-write token instead of OIDC', async () => {
      delete process.env.BLOB_STORE_ID
      process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_abc123'

      await expect(addPhoto(7, await phonePhoto())).resolves.toEqual({
        url: STORED,
      })
    })

    it.each([
      [
        'a PNG',
        async () =>
          new Uint8Array(
            await sharp({
              create: { width: 4, height: 4, channels: 3, background: '#fff' },
            })
              .png()
              .toBuffer(),
          ),
      ],
      [
        'an SVG',
        async () =>
          new TextEncoder().encode(
            '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
          ),
      ],
      [
        'a page that only starts like a JPEG',
        async () =>
          new Uint8Array([
            ...Buffer.from('ffd8ffe00010', 'hex'),
            ...new TextEncoder().encode('JFIF\0<html><script></script></html>'),
          ]),
      ],
      ['nothing at all', async () => new Uint8Array()],
    ])('turns away %s as not a photo', async (_, file) => {
      await expect(addPhoto(7, await file())).resolves.toEqual({
        error: 'INVALID_PHOTO',
        message: 'That photo couldn’t be read. Try another.',
      })
      expect(put).not.toHaveBeenCalled()
      expect(repo.createImage).not.toHaveBeenCalled()
    })

    it('turns away a small file that opens into a huge image', async () => {
      const huge = await sharp({
        create: { width: 4100, height: 4100, channels: 3, background: '#fff' },
      })
        .jpeg({ quality: 10 })
        .toBuffer()
      expect(huge.length).toBeLessThan(LIMITS.bytes)

      await expect(addPhoto(7, new Uint8Array(huge))).resolves.toMatchObject({
        error: 'INVALID_PHOTO',
      })
      expect(put).not.toHaveBeenCalled()
    })

    it('turns away a photo over the size limit', async () => {
      const big = new Uint8Array(LIMITS.bytes + 1)
      big.set(await phonePhoto())

      await expect(addPhoto(7, big)).resolves.toEqual({
        error: 'PHOTO_TOO_BIG',
        message: 'That photo is too big. Try another.',
      })
      expect(put).not.toHaveBeenCalled()
    })

    it('stops at the photos one person can add in a day', async () => {
      const now = Date.now()
      repo.countUploads.mockResolvedValue(LIMITS.perDay)

      await expect(addPhoto(7, await phonePhoto())).resolves.toEqual({
        error: 'PHOTO_LIMIT',
        message: `You can add up to ${LIMITS.perDay} photos a day. Try again tomorrow.`,
      })
      const [userId, since] = repo.countUploads.mock.calls[0]
      expect(userId).toBe(7)
      expect(now - since.getTime()).toBeGreaterThanOrEqual(DAY_MS - 1000)
      expect(now - since.getTime()).toBeLessThanOrEqual(DAY_MS)
      expect(put).not.toHaveBeenCalled()
    })

    it('stops at the photos one person can keep', async () => {
      repo.countKept.mockResolvedValue(LIMITS.kept)

      await expect(addPhoto(7, await phonePhoto())).resolves.toEqual({
        error: 'PHOTO_LIMIT',
        message: `You can keep up to ${LIMITS.kept} photos. Remove some from your recipes to add more.`,
      })
      expect(repo.countKept).toHaveBeenCalledWith(7)
      expect(put).not.toHaveBeenCalled()
    })

    it.each([
      ['30 days of uploads', () => repo.countAllUploads, LIMITS.perMonth],
      ['the bytes kept', () => repo.sumKeptBytes, LIMITS.keptBytes],
    ])(
      'pauses uploads for everyone at the limit of %s',
      async (_, count, limit) => {
        count().mockResolvedValue(limit)

        await expect(addPhoto(7, await phonePhoto())).resolves.toEqual({
          error: 'PHOTOS_UNAVAILABLE',
          message: 'Photos can’t be added right now.',
        })
        expect(put).not.toHaveBeenCalled()
        expect(console.warn).toHaveBeenCalled()
      },
    )

    it('counts everyone’s uploads over the last 30 days', async () => {
      const now = Date.now()

      await addPhoto(7, await phonePhoto())

      const [since] = repo.countAllUploads.mock.calls[0]
      expect(now - since.getTime()).toBeGreaterThanOrEqual(30 * DAY_MS - 1000)
      expect(now - since.getTime()).toBeLessThanOrEqual(30 * DAY_MS)
    })

    it('says photos can’t be added without a Blob store', async () => {
      delete process.env.BLOB_STORE_ID

      await expect(addPhoto(7, await phonePhoto())).resolves.toMatchObject({
        error: 'PHOTOS_UNAVAILABLE',
      })
      expect(put).not.toHaveBeenCalled()
    })

    it('says photos can’t be added when Blob fails', async () => {
      const failure = new Error('Blob is down')
      jest.mocked(put).mockRejectedValue(failure)

      await expect(addPhoto(7, await phonePhoto())).resolves.toMatchObject({
        error: 'PHOTOS_UNAVAILABLE',
      })
      expect(console.error).toHaveBeenCalledWith(expect.any(String), failure)
      expect(repo.createImage).not.toHaveBeenCalled()
    })

    it('deletes the file again when it can’t be recorded, so none is left behind', async () => {
      repo.createImage.mockRejectedValueOnce(new Error('Database is down'))

      await expect(addPhoto(7, await phonePhoto())).rejects.toThrow(
        'Database is down',
      )
      expect(del).toHaveBeenCalledWith(STORED)
    })
  })

  describe('deletePhotos', () => {
    const photos = [
      { id: 3, url: STORED },
      { id: 4, url: `${STORED}?2` },
    ]

    it('deletes each file and the image optimizer’s copies, then notes it', async () => {
      await expect(deletePhotos(photos)).resolves.toBe(2)

      expect(del).toHaveBeenCalledWith(STORED)
      expect(dangerouslyDeleteBySrcImage).toHaveBeenCalledWith(STORED)
      expect(repo.markDeleted).toHaveBeenCalledWith(3)
      expect(repo.markDeleted).toHaveBeenCalledWith(4)
    })

    it.each([
      ['its file', () => jest.mocked(del)],
      [
        'the optimizer’s copies',
        () => jest.mocked(dangerouslyDeleteBySrcImage),
      ],
    ])(
      'leaves a photo for the next cleanup when %s can’t be deleted',
      async (_, deleting) => {
        const failure = new Error('Not now')
        deleting().mockRejectedValueOnce(failure)

        await expect(deletePhotos(photos)).resolves.toBe(1)

        expect(console.error).toHaveBeenCalledWith(expect.any(String), failure)
        expect(repo.markDeleted).not.toHaveBeenCalledWith(3)
        expect(repo.markDeleted).toHaveBeenCalledWith(4)
      },
    )
  })

  describe('deleteUnusedPhotos', () => {
    it('deletes the photos on no recipe that were uploaded over a day ago', async () => {
      const now = new Date('2026-10-22T09:00:00Z')
      repo.findUnused.mockResolvedValue([{ id: 3, url: STORED }])

      await expect(deleteUnusedPhotos(now)).resolves.toEqual({ deleted: 1 })

      expect(repo.findUnused).toHaveBeenCalledWith(
        new Date('2026-10-21T09:00:00Z'),
      )
      expect(del).toHaveBeenCalledWith(STORED)
      expect(repo.markDeleted).toHaveBeenCalledWith(3)
    })
  })
})

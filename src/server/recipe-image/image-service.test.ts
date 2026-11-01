/** @jest-environment node */
import { copy, del, put } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import sharp from 'sharp'
import * as repository from './image-repository'
import {
  addPhoto,
  copyPhoto,
  deletePhotos,
  deleteUnusedPhotos,
  pictureFor,
  stillThere,
} from './image-service'
import { RECIPE_PHOTO_LIMITS as LIMITS } from '@/constants'

jest.mock('server-only', () => ({}))
jest.mock('@vercel/blob', () => ({
  put: jest.fn(),
  del: jest.fn(),
  copy: jest.fn(),
}))
jest.mock('@vercel/functions', () => ({
  dangerouslyDeleteBySrcImage: jest.fn(),
}))
jest.mock('./image-repository', () => ({
  reserveImage: jest.fn(),
  recordStored: jest.fn(),
  countUploads: jest.fn(),
  countAllUploads: jest.fn(),
  countKept: jest.fn(),
  sumKeptBytes: jest.fn(),
  findByUrl: jest.fn(),
  findOnRecipe: jest.fn(),
  findUnused: jest.fn(),
  claimForDeleting: jest.fn(),
  unclaim: jest.fn(),
  markDeleted: jest.fn(),
}))

const repo = jest.mocked(repository)

// The transaction an upload is let through in, one at a time
const TX = { transaction: 'upload' } as never
// The row an upload is counted with
const RESERVED = 9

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

// A Blob that doesn't answer until the request is given up on, and when it
// was asked
function blobNotAnswering(command: typeof put | typeof del) {
  return new Promise<void>(asked => {
    jest.mocked(command).mockImplementation(((...args: unknown[]) => {
      const { abortSignal } = args.at(-1) as { abortSignal: AbortSignal }
      asked()
      return new Promise((_, reject) =>
        abortSignal.addEventListener('abort', () => reject(abortSignal.reason)),
      )
    }) as never)
  })
}

beforeEach(() => {
  process.env.BLOB_STORE_ID = 'store_abc123'
  // As a .env might have it
  delete process.env.BLOB_READ_WRITE_TOKEN
  repo.reserveImage.mockImplementation(async (_userId, _bytes, refuse) => {
    const refused = await refuse(TX)
    return refused ? { refused } : { id: RESERVED }
  })
  repo.claimForDeleting.mockResolvedValue(true)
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
      const photo = await phonePhoto()

      await expect(addPhoto(7, photo)).resolves.toEqual({ url: STORED })

      expect(put).toHaveBeenCalledWith(
        'recipe-photos/photo.jpg',
        expect.any(Buffer),
        {
          access: 'public',
          addRandomSuffix: true,
          contentType: 'image/jpeg',
          abortSignal: expect.any(AbortSignal),
        },
      )
      expect(repo.reserveImage).toHaveBeenCalledWith(
        7,
        photo.length,
        expect.any(Function),
      )
      expect(repo.recordStored).toHaveBeenCalledWith(
        RESERVED,
        STORED,
        storedPhoto().length,
      )
      expect(repo.reserveImage.mock.invocationCallOrder[0]).toBeLessThan(
        jest.mocked(put).mock.invocationCallOrder[0],
      )
    })

    it('counts the upload against every limit as it’s let through, one at a time', async () => {
      await addPhoto(7, await phonePhoto())

      expect(repo.countUploads).toHaveBeenLastCalledWith(
        7,
        expect.any(Date),
        TX,
      )
      expect(repo.countKept).toHaveBeenLastCalledWith(7, TX)
      expect(repo.countAllUploads).toHaveBeenLastCalledWith(
        expect.any(Date),
        TX,
      )
      expect(repo.sumKeptBytes).toHaveBeenLastCalledWith(TX)
    })

    it('turns the photo away when uploads let through meanwhile reached the limit', async () => {
      // Under the limit until the uploads before it are counted
      repo.countUploads.mockImplementation((async (
        _userId: number,
        _since: Date,
        db?: unknown,
      ) => (db ? LIMITS.perDay : 0)) as never)

      await expect(addPhoto(7, await phonePhoto())).resolves.toMatchObject({
        error: 'PHOTO_LIMIT',
      })
      expect(put).not.toHaveBeenCalled()
    })

    it('lets through only the photos left for the day when many are sent at once', async () => {
      const rows: { userId: number; bytes: number }[] = []
      const mine = (userId: number) =>
        rows.filter(row => row.userId === userId).length
      repo.countUploads.mockImplementation((async (userId: number) =>
        mine(userId)) as never)
      repo.countKept.mockImplementation(async userId => mine(userId))
      repo.countAllUploads.mockImplementation(
        (async () => rows.length) as never,
      )
      repo.sumKeptBytes.mockImplementation(async () =>
        rows.reduce((sum, row) => sum + row.bytes, 0),
      )
      // One at a time, as the database's lock lets them through
      let turn = Promise.resolve()
      repo.reserveImage.mockImplementation((userId, bytes, refuse) => {
        const reserving = turn.then(async () => {
          const refused = await refuse(TX)
          if (refused) return { refused }
          rows.push({ userId, bytes })
          return { id: rows.length }
        })
        turn = reserving.then(() => {})
        return reserving
      })
      // Blob takes a while to store each one
      jest.mocked(put).mockImplementation((async () => {
        await new Promise(resolve => setTimeout(resolve, 20))
        return { url: STORED }
      }) as never)
      const photo = await phonePhoto()

      const results = await Promise.all(
        Array.from({ length: 30 }, () => addPhoto(7, photo)),
      )

      expect(results.filter(result => 'url' in result)).toHaveLength(
        LIMITS.perDay,
      )
      expect(results.filter(result => 'error' in result)).toEqual(
        Array.from({ length: 30 - LIMITS.perDay }, () =>
          expect.objectContaining({ error: 'PHOTO_LIMIT' }),
        ),
      )
      expect(put).toHaveBeenCalledTimes(LIMITS.perDay)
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

    it('makes a photo bigger than browsers shrink it to smaller', async () => {
      await addPhoto(
        7,
        await phonePhoto({ width: LIMITS.side * 1.25, height: LIMITS.side }),
      )

      await expect(sharp(storedPhoto()).metadata()).resolves.toMatchObject({
        width: LIMITS.side,
        height: LIMITS.side * 0.8,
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
      expect(repo.recordStored).not.toHaveBeenCalled()
    })

    it('counts a file that only looks like a JPEG, so they can’t be sent without end', async () => {
      const page = new Uint8Array([
        ...Buffer.from('ffd8ffe00010', 'hex'),
        ...new TextEncoder().encode('JFIF\0<html></html>'),
      ])

      await expect(addPhoto(7, page)).resolves.toMatchObject({
        error: 'INVALID_PHOTO',
      })
      expect(repo.reserveImage).toHaveBeenCalled()
      expect(repo.markDeleted).toHaveBeenCalledWith(RESERVED)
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
      expect(repo.countKept.mock.calls[0][0]).toBe(7)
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
      expect(repo.recordStored).not.toHaveBeenCalled()
      // Still counted, as Blob may have kept it
      expect(repo.markDeleted).toHaveBeenCalledWith(RESERVED)
    })

    it('gives up on a Blob that doesn’t answer, rather than letting its SDK retry for minutes', async () => {
      const photo = await phonePhoto()
      jest.useFakeTimers({
        doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
      })
      try {
        const asked = blobNotAnswering(put)

        const adding = addPhoto(7, photo)
        await asked
        await jest.advanceTimersByTimeAsync(15_000)

        await expect(adding).resolves.toMatchObject({
          error: 'PHOTOS_UNAVAILABLE',
        })
        // The SDK stops retrying at an AbortError, and not at a TimeoutError
        const options = jest.mocked(put).mock.calls[0][2]
        expect(options.abortSignal?.reason).toMatchObject({
          name: 'AbortError',
        })
      } finally {
        jest.useRealTimers()
      }
    })

    it('deletes the file again when it can’t be recorded, so none is left behind', async () => {
      repo.recordStored.mockRejectedValueOnce(new Error('Database is down'))

      await expect(addPhoto(7, await phonePhoto())).rejects.toThrow(
        'Database is down',
      )
      expect(del).toHaveBeenCalledWith(STORED, {
        abortSignal: expect.any(AbortSignal),
      })
    })
  })

  describe('deletePhotos', () => {
    const photos = [
      { id: 3, url: STORED },
      { id: 4, url: `${STORED}?2` },
    ]

    it('notes each as deleted, then deletes its file and the image optimizer’s copies', async () => {
      await expect(deletePhotos(photos)).resolves.toBe(2)

      expect(repo.claimForDeleting).toHaveBeenCalledWith(3)
      expect(repo.claimForDeleting).toHaveBeenCalledWith(4)
      expect(del).toHaveBeenCalledWith(STORED, {
        abortSignal: expect.any(AbortSignal),
      })
      expect(dangerouslyDeleteBySrcImage).toHaveBeenCalledWith(STORED)
      expect(repo.claimForDeleting.mock.invocationCallOrder[0]).toBeLessThan(
        jest.mocked(del).mock.invocationCallOrder[0],
      )
      expect(repo.unclaim).not.toHaveBeenCalled()
    })

    it('leaves a photo a recipe was saved with since it was chosen', async () => {
      repo.claimForDeleting.mockResolvedValueOnce(false)

      await expect(deletePhotos(photos)).resolves.toBe(1)

      expect(del).not.toHaveBeenCalledWith(STORED, expect.anything())
      expect(dangerouslyDeleteBySrcImage).not.toHaveBeenCalledWith(STORED)
      expect(del).toHaveBeenCalledWith(`${STORED}?2`, expect.anything())
    })

    it('notes an upload that never finished as deleted, with no file to delete', async () => {
      await expect(
        deletePhotos([{ id: 5, url: 'pending:2f1c' }]),
      ).resolves.toBe(1)

      expect(repo.claimForDeleting).toHaveBeenCalledWith(5)
      expect(del).not.toHaveBeenCalled()
      expect(dangerouslyDeleteBySrcImage).not.toHaveBeenCalled()
    })

    it('gives up on a Blob that doesn’t answer, leaving the photo for the next cleanup', async () => {
      jest.useFakeTimers({
        doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
      })
      try {
        const asked = blobNotAnswering(del)

        const deleting = deletePhotos([photos[0]])
        await asked
        await jest.advanceTimersByTimeAsync(10_000)

        await expect(deleting).resolves.toBe(0)
        expect(repo.unclaim).toHaveBeenCalledWith(3)
        const [, options] = jest.mocked(del).mock.calls[0]
        expect(options?.abortSignal?.reason).toMatchObject({
          name: 'AbortError',
        })
      } finally {
        jest.useRealTimers()
      }
    })

    it.each([
      ['its file', () => jest.mocked(del)],
      [
        'the optimizer’s copies',
        () => jest.mocked(dangerouslyDeleteBySrcImage),
      ],
    ])(
      'puts a photo back for the next cleanup when %s can’t be deleted',
      async (_, deleting) => {
        const failure = new Error('Not now')
        deleting().mockRejectedValueOnce(failure)

        await expect(deletePhotos(photos)).resolves.toBe(1)

        expect(console.error).toHaveBeenCalledWith(expect.any(String), failure)
        expect(repo.unclaim).toHaveBeenCalledWith(3)
        expect(repo.unclaim).not.toHaveBeenCalledWith(4)
      },
    )
  })

  describe('deleteUnusedPhotos', () => {
    it('deletes the photos on no recipe that were uploaded 23 hours ago or more', async () => {
      const now = new Date('2026-10-22T09:00:00Z')
      repo.findUnused.mockResolvedValue([{ id: 3, url: STORED }])

      await expect(deleteUnusedPhotos(now)).resolves.toEqual({ deleted: 1 })

      // Hobby runs crons up to 59 minutes late, so a photo a run just misses
      // still goes within two days
      expect(repo.findUnused).toHaveBeenCalledWith(
        new Date('2026-10-21T10:00:00Z'),
      )
      expect(repo.claimForDeleting).toHaveBeenCalledWith(3)
      expect(del).toHaveBeenCalledWith(STORED, expect.anything())
    })

    it('starts no delete it might be stopped in the middle of', async () => {
      let clock = Date.parse('2026-10-22T09:00:00Z')
      const now = jest.spyOn(Date, 'now').mockImplementation(() => clock)
      repo.findUnused.mockResolvedValue([
        { id: 3, url: STORED },
        { id: 4, url: `${STORED}?2` },
        { id: 5, url: `${STORED}?3` },
      ])
      // A Blob so slow that each delete takes 150 s
      jest.mocked(del).mockImplementation(async () => {
        clock += 150_000
      })
      try {
        await expect(deleteUnusedPhotos()).resolves.toEqual({ deleted: 2 })

        // The last waits, still on no recipe, for the next cleanup
        expect(repo.claimForDeleting).not.toHaveBeenCalledWith(5)
      } finally {
        now.mockRestore()
      }
    })
  })

  describe('pictureFor', () => {
    beforeEach(() => {
      repo.findByUrl.mockReset()
    })

    it('keeps the person’s own waiting photo', async () => {
      repo.findByUrl.mockResolvedValueOnce({ id: 5, userId: 7 } as never)

      await expect(pictureFor(7, STORED)).resolves.toEqual({
        imageUrl: STORED,
        imageId: 5,
      })
    })

    it.each([
      [
        'with a dot after its host',
        'https://abc123.public.blob.vercel-storage.com./recipe-photos/photo-Xy7Qe2.jpg',
      ],
      [
        'with that dot written as %2E',
        'https://abc123.public.blob.vercel-storage.com%2E/recipe-photos/photo-Xy7Qe2.jpg',
      ],
      [
        'in a private store',
        'https://abc123.private.blob.vercel-storage.com/recipe-photos/photo-Xy7Qe2.jpg',
      ],
    ])(
      'drops a Blob address Feast Planner doesn’t keep, %s',
      async (_, imageUrl) => {
        await expect(pictureFor(7, imageUrl)).resolves.toEqual({
          imageUrl: '',
        })
        expect(repo.findByUrl).toHaveBeenCalledWith(imageUrl)
      },
    )

    it('keeps a link to another site’s photo as it is', async () => {
      const imageUrl = 'https://soup.example.com/tomato.jpg'

      await expect(pictureFor(7, imageUrl)).resolves.toEqual({ imageUrl })
      expect(repo.findByUrl).not.toHaveBeenCalled()
    })

    // Someone in the recipe's household, editing it, keeps the photo on it
    it('keeps the photo already on the recipe, whoever added it', async () => {
      repo.findByUrl.mockResolvedValueOnce({
        id: 5,
        userId: 8,
        recipeId: 3,
      } as never)

      await expect(pictureFor(7, STORED, 3)).resolves.toEqual({
        imageUrl: STORED,
        imageId: 5,
      })
    })

    it.each([
      ['someone else’s waiting photo', { id: 5, userId: 8 }, 3],
      ['a photo on another recipe', { id: 5, userId: 7, recipeId: 4 }, 3],
      [
        'someone else’s photo, for a new recipe',
        { id: 5, userId: 8 },
        undefined,
      ],
      [
        'a deleted photo, even on this recipe',
        { id: 5, userId: 7, recipeId: 3, deletedAt: new Date() },
        3,
      ],
    ])('drops %s', async (_, image, recipeId) => {
      repo.findByUrl.mockResolvedValueOnce(image as never)

      await expect(pictureFor(7, STORED, recipeId)).resolves.toEqual({
        imageUrl: '',
      })
    })
  })

  describe('copyPhoto', () => {
    // A photo on the recipe a share link gives, as Blob keeps it
    const SHARED =
      'https://abc123.public.blob.vercel-storage.com/recipe-photos/photo-Ab1Cd2.jpg'

    beforeEach(() => {
      repo.findByUrl.mockReset()
      repo.findByUrl.mockResolvedValue({
        id: 5,
        userId: 8,
        recipeId: 3,
        bytes: 120_000,
      } as never)
      jest.mocked(copy).mockResolvedValue({ url: STORED } as never)
    })

    it('copies a kept photo to a file of its own, counted as the person’s, waiting for the copy', async () => {
      await expect(copyPhoto(7, SHARED)).resolves.toEqual({
        imageUrl: STORED,
        imageId: RESERVED,
      })

      expect(copy).toHaveBeenCalledWith(SHARED, 'recipe-photos/photo.jpg', {
        access: 'public',
        addRandomSuffix: true,
        contentType: 'image/jpeg',
        abortSignal: expect.any(AbortSignal),
      })
      expect(repo.reserveImage).toHaveBeenCalledWith(
        7,
        120_000,
        expect.any(Function),
      )
      expect(repo.countUploads).toHaveBeenCalledWith(7, expect.any(Date), TX)
      expect(repo.recordStored).toHaveBeenCalledWith(RESERVED, STORED, 120_000)
    })

    it('keeps another site’s photo as it is, copying nothing', async () => {
      const imageUrl = 'https://soup.example.com/tomato.jpg'

      await expect(copyPhoto(7, imageUrl)).resolves.toEqual({ imageUrl })
      expect(copy).not.toHaveBeenCalled()
    })

    it.each([
      ['gone from Feast Planner', undefined],
      ['deleted', { id: 5, userId: 8, bytes: 9, deletedAt: new Date() }],
    ])('gives no photo for one that’s %s', async (_, image) => {
      repo.findByUrl.mockResolvedValue(image as never)

      await expect(copyPhoto(7, SHARED)).resolves.toEqual({ imageUrl: '' })
      expect(repo.reserveImage).not.toHaveBeenCalled()
      expect(copy).not.toHaveBeenCalled()
    })

    it('gives no photo once the person has added as many as they may today', async () => {
      repo.countUploads.mockResolvedValue(LIMITS.perDay)

      await expect(copyPhoto(7, SHARED)).resolves.toEqual({ imageUrl: '' })
      expect(copy).not.toHaveBeenCalled()
    })

    it('gives no photo when its file is gone or Blob fails, counting the try', async () => {
      jest.mocked(copy).mockRejectedValue(new Error('BlobNotFoundError'))

      await expect(copyPhoto(7, SHARED)).resolves.toEqual({ imageUrl: '' })
      expect(repo.markDeleted).toHaveBeenCalledWith(RESERVED)
      expect(repo.recordStored).not.toHaveBeenCalled()
    })

    it('gives no photo without a Blob store', async () => {
      delete process.env.BLOB_STORE_ID

      await expect(copyPhoto(7, SHARED)).resolves.toEqual({ imageUrl: '' })
      expect(copy).not.toHaveBeenCalled()
    })

    it('deletes the copied file again when it can’t be recorded', async () => {
      repo.recordStored.mockRejectedValueOnce(new Error('database down'))

      await expect(copyPhoto(7, SHARED)).rejects.toThrow('database down')
      expect(del).toHaveBeenCalledWith(STORED, expect.anything())
    })
  })

  describe('stillThere', () => {
    beforeEach(() => {
      repo.findByUrl.mockReset()
    })

    it('shows another site’s photo as it is', async () => {
      const imageUrl = 'https://soup.example.com/tomato.jpg'

      await expect(stillThere(imageUrl)).resolves.toBe(imageUrl)
      expect(repo.findByUrl).not.toHaveBeenCalled()
    })

    it.each([
      ['still kept', { id: 5 }, STORED],
      ['deleted', { id: 5, deletedAt: new Date() }, ''],
      ['gone', undefined, ''],
    ])(
      'shows a photo of Feast Planner’s only while it’s there: %s',
      async (_, image, shown) => {
        repo.findByUrl.mockResolvedValue(image as never)

        await expect(stillThere(STORED)).resolves.toBe(shown)
      },
    )
  })
})

import {
  attachRecipePhoto,
  PhotoUploadError,
  shrinkRecipePhoto,
  uploadRecipePhoto,
} from './recipe-photo'
import { PhotoError, RECIPE_PHOTO, shrinkPhoto } from '@/utils/shrink-photo'
import type { ShrunkPhoto } from '@/utils/types'

// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const PHOTO_URL =
  'https://store.public.blob.vercel-storage.com/recipe-photos/photo-a1b2.jpg'
const SHRUNK: ShrunkPhoto = {
  type: 'image/jpeg',
  data: '/9j/4A==',
  preview: 'data:image/jpeg;base64,/9j/4A==',
}
const file = new File(['photo'], 'soup.jpg', { type: 'image/jpeg' })

function mockFetch(status: number, body?: unknown) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    // An answer that isn't JSON, such as a proxy's error page
    json: () =>
      body === undefined
        ? Promise.reject(new SyntaxError('Not JSON'))
        : Promise.resolve(body),
  })
  globalThis.fetch = fetchMock
  return fetchMock
}

describe('components/recipe/utils/recipe-photo', () => {
  describe('shrinkRecipePhoto', () => {
    it('makes a photo the size Feast Planner keeps', async () => {
      jest.mocked(shrinkPhoto).mockResolvedValue(SHRUNK)

      await expect(shrinkRecipePhoto(file)).resolves.toBe(SHRUNK)
      expect(shrinkPhoto).toHaveBeenCalledWith(file, RECIPE_PHOTO)
    })

    it('says why a photo couldn’t be got ready', async () => {
      jest
        .mocked(shrinkPhoto)
        .mockRejectedValue(new PhotoError('That photo is too big.'))

      await expect(shrinkRecipePhoto(file)).rejects.toThrow(
        new PhotoError('That photo is too big.'),
      )
    })

    it('says a photo couldn’t be opened, whatever else went wrong', async () => {
      jest.mocked(shrinkPhoto).mockRejectedValue(new TypeError('No canvas'))

      const shrinking = shrinkRecipePhoto(file)

      await expect(shrinking).rejects.toBeInstanceOf(PhotoError)
      await expect(shrinking).rejects.toThrow(
        'That photo couldn’t be opened. Try another.',
      )
    })
  })

  describe('uploadRecipePhoto', () => {
    it('sends the JPEG’s bytes and gives where it’s kept', async () => {
      const fetchMock = mockFetch(201, { url: PHOTO_URL })

      await expect(uploadRecipePhoto(SHRUNK)).resolves.toBe(PHOTO_URL)

      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe('/api/recipe/photo')
      expect(init).toMatchObject({
        method: 'POST',
        headers: { 'content-type': 'image/jpeg' },
      })
      expect(init.body).toBeInstanceOf(Blob)
      expect(init.body.type).toBe('image/jpeg')
    })

    it('gives the server’s reason a photo wasn’t added, with its status', async () => {
      mockFetch(429, { message: 'You can add up to 20 photos a day.' })

      const uploading = uploadRecipePhoto(SHRUNK)

      await expect(uploading).rejects.toThrow(
        new PhotoUploadError('You can add up to 20 photos a day.'),
      )
      await expect(uploading).rejects.toMatchObject({ status: 429 })
    })

    it('says the photo wasn’t added when the answer says nothing', async () => {
      mockFetch(502)

      await expect(uploadRecipePhoto(SHRUNK)).rejects.toThrow(
        'The photo couldn’t be added. Try again.',
      )
    })
  })

  describe('attachRecipePhoto', () => {
    it('puts the photo on the recipe by its address alone, and gives the recipe', async () => {
      const recipe = { id: 9, imageUrl: PHOTO_URL }
      const fetchMock = mockFetch(200, recipe)

      await expect(attachRecipePhoto(9, PHOTO_URL)).resolves.toEqual(recipe)

      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe('/api/recipe/9/photo')
      expect(init).toMatchObject({
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
      })
      expect(JSON.parse(init.body)).toEqual({ url: PHOTO_URL })
    })

    it('gives the server’s reason a photo can’t go on, with its status', async () => {
      mockFetch(422, { message: 'That photo can’t be added to this recipe.' })

      const attaching = attachRecipePhoto(9, PHOTO_URL)

      await expect(attaching).rejects.toBeInstanceOf(PhotoUploadError)
      await expect(attaching).rejects.toMatchObject({
        message: 'That photo can’t be added to this recipe.',
        status: 422,
      })
    })

    it('says the photo wasn’t added when the answer says nothing', async () => {
      mockFetch(500)

      await expect(attachRecipePhoto(9, PHOTO_URL)).rejects.toThrow(
        'The photo couldn’t be added. Try again.',
      )
    })
  })
})

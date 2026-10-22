import {
  fitWithin,
  PHOTO_SIDE,
  PhotoError,
  photoBytes,
  RECIPE_PHOTO,
  shrinkPhoto,
} from './shrink-photo'

const drawImage = jest.fn()
const toDataURL = jest.spyOn(HTMLCanvasElement.prototype, 'toDataURL')

// A JPEG in base64 that comes to this many bytes, and its preview
const base64Of = (bytes: number) => 'A'.repeat((bytes / 3) * 4)
const jpegOf = (bytes: number) => `data:image/jpeg;base64,${base64Of(bytes)}`

const photo = new File(['photo'], 'dinner.jpg', { type: 'image/jpeg' })

// jsdom's Blob can't give its bytes back itself, so it's read as base64
function readBack(blob: Blob) {
  return new Promise<string>(resolve => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result)))
    reader.readAsDataURL(blob)
  })
}

// jsdom has no canvas to draw on, nor a way to decode a photo
beforeEach(() => {
  globalThis.createImageBitmap = jest
    .fn()
    .mockResolvedValue({ width: 4032, height: 3024, close: jest.fn() })
  jest
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({ drawImage } as never)
  toDataURL.mockReturnValue(jpegOf(300_000))
})

describe('utils/shrink-photo', () => {
  it('shrinks a big photo to fit, keeping its shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: PHOTO_SIDE, height: 1176 })
    expect(fitWithin(3024, 4032)).toEqual({ width: 1176, height: PHOTO_SIDE })
  })

  it('leaves a small photo as it is', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it('never makes a side nothing', () => {
    expect(fitWithin(10_000, 1, 100)).toEqual({ width: 100, height: 1 })
  })

  it('makes a photo to read the size AI reads it at', async () => {
    const shrunk = await shrinkPhoto(photo)

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1568, 1176)
    expect(shrunk).toEqual({
      type: 'image/jpeg',
      data: base64Of(300_000),
      preview: jpegOf(300_000),
    })
  })

  it('makes a recipe’s own photo a little bigger', async () => {
    await shrinkPhoto(photo, RECIPE_PHOTO)

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1600, 1200)
  })

  it('lowers the quality until the photo fits', async () => {
    toDataURL
      .mockReturnValueOnce(jpegOf(1_200_000))
      .mockReturnValueOnce(jpegOf(900_000))

    const shrunk = await shrinkPhoto(photo, RECIPE_PHOTO)

    expect(shrunk.preview).toBe(jpegOf(900_000))
    expect(toDataURL.mock.calls).toEqual([
      ['image/jpeg', 0.82],
      ['image/jpeg', 0.7],
    ])
  })

  it('says when a photo is too big even at its lowest quality', async () => {
    toDataURL.mockReturnValue(jpegOf(1_200_000))

    await expect(shrinkPhoto(photo, RECIPE_PHOTO)).rejects.toThrow(
      new PhotoError('That photo is too big. Try another.'),
    )
  })

  it('says when the browser can’t open a photo', async () => {
    jest.mocked(createImageBitmap).mockRejectedValue(new Error('HEIC'))
    URL.createObjectURL = jest.fn(() => 'blob:photo')
    URL.revokeObjectURL = jest.fn()
    HTMLImageElement.prototype.decode = jest
      .fn()
      .mockRejectedValue(new Error('HEIC'))

    await expect(shrinkPhoto(photo)).rejects.toThrow(
      new PhotoError('That photo couldn’t be opened. Try a JPEG or PNG photo.'),
    )
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo')
  })

  it('turns a photo back into its bytes, to send without base64', async () => {
    const bytes = photoBytes({ type: 'image/jpeg', data: '/9j/4A==' })

    expect(bytes).toMatchObject({ type: 'image/jpeg', size: 4 })
    expect(await readBack(bytes)).toBe('data:image/jpeg;base64,/9j/4A==')
  })
})

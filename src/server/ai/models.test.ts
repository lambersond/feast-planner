/** @jest-environment node */
import { aiModel, photoModel } from './models'

jest.mock('server-only', () => ({}))

const PAGE_MODEL = 'anthropic/claude-haiku-5.5'
const PHOTO_MODEL = 'anthropic/claude-sonnet-5.5'

afterEach(() => {
  delete process.env.RECIPE_AI_MODEL
  delete process.env.RECIPE_PHOTO_MODEL
})

describe('server/ai/models', () => {
  it.each([
    ['both', PAGE_MODEL, PHOTO_MODEL, PAGE_MODEL, PHOTO_MODEL],
    [
      'only the page model, which photos use too',
      PAGE_MODEL,
      undefined,
      PAGE_MODEL,
      PAGE_MODEL,
    ],
    [
      'only the photo model, so pages aren’t read with AI',
      undefined,
      PHOTO_MODEL,
      undefined,
      PHOTO_MODEL,
    ],
    ['neither', undefined, undefined, undefined, undefined],
    ['blank ones, as unset', ' ', ' ', undefined, undefined],
  ])(
    'reads with the models chosen: %s',
    (_, pageSetting, photoSetting, page, photo) => {
      if (pageSetting !== undefined) process.env.RECIPE_AI_MODEL = pageSetting
      if (photoSetting !== undefined) {
        process.env.RECIPE_PHOTO_MODEL = photoSetting
      }

      expect(aiModel()).toBe(page)
      expect(photoModel()).toBe(photo)
    },
  )
})

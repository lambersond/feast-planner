/** @jest-environment node */
import { readRecipeFromPhotos, readRecipeWithAi } from './ai-reader'
import {
  addImportUrls,
  countAiReads,
  findImport,
  recordAiRead,
  saveImport,
} from './import-cache'
import {
  importPageFor,
  importPhotosFor,
  importRecipeFor,
} from './import-for-user'
import { importRecipe, photoImport } from './import-recipe'
import { AI_READS_PER_DAY } from '@/constants'
import type { ImportOptions } from './types'

jest.mock('server-only', () => ({}))
jest.mock('./ai-reader', () => ({
  readRecipeFromPhotos: jest.fn(),
  readRecipeWithAi: jest.fn(),
}))
jest.mock('./import-cache', () => ({
  addImportUrls: jest.fn(),
  countAiReads: jest.fn(),
  findImport: jest.fn(),
  recordAiRead: jest.fn(),
  saveImport: jest.fn(),
}))
jest.mock('./import-recipe', () => ({
  importRecipe: jest.fn(),
  photoImport: jest.fn(),
}))

const pageUrl = new URL('https://chili.example.com/grandma')

// What the last import handed the importer
function lastImport() {
  const [url, options] = jest.mocked(importRecipe).mock.calls.at(-1) ?? []
  return { url, options: options ?? {} }
}

// What importRecipeFor hands the importer for this person
async function optionsFor(userId = 7): Promise<ImportOptions> {
  await importRecipeFor(userId, pageUrl.href)
  return lastImport().options
}

const MODEL = 'anthropic/claude-haiku-5.5'
// As AI Gateway answers for a model the account's plan doesn't include
const TURNED_AWAY = Object.assign(
  new Error('Free tier users do not have access to this model.'),
  { name: 'GatewayInternalServerError', statusCode: 403 },
)
const PHOTO_MODEL = 'anthropic/claude-sonnet-5.5'

beforeEach(() => {
  process.env.RECIPE_AI_MODEL = MODEL
  jest.mocked(countAiReads).mockResolvedValue(0)
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  delete process.env.RECIPE_AI_MODEL
  delete process.env.RECIPE_PHOTO_MODEL
})

describe('server/recipe-import/import-for-user', () => {
  it('leaves AI out until a model is chosen', async () => {
    delete process.env.RECIPE_AI_MODEL

    const { readWithAi } = await optionsFor()

    expect(readWithAi).toBeUndefined()
  })

  it('reads with the chosen model, counting the read for the person', async () => {
    const recipe = { title: 'Chili' }
    jest.mocked(readRecipeWithAi).mockResolvedValue(recipe as never)
    const { readWithAi } = await optionsFor(7)

    await expect(readWithAi?.('Chili\nSimmer it.', pageUrl)).resolves.toEqual({
      recipe,
    })
    expect(readRecipeWithAi).toHaveBeenCalledWith(
      'Chili\nSimmer it.',
      pageUrl,
      MODEL,
    )
    expect(recordAiRead).toHaveBeenCalledWith(7)
  })

  it('leaves reading a downloaded page’s text to the importer, from its HTML', async () => {
    const { readText } = await optionsFor()

    expect(readText).toBeUndefined()
  })

  it('stops reading at the day’s limit, saying that’s why', async () => {
    jest.mocked(countAiReads).mockResolvedValue(AI_READS_PER_DAY)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('Chili', pageUrl)).resolves.toEqual({
      warning: `AI reads up to ${AI_READS_PER_DAY} pages a day for each person, and you've reached that today.`,
      reason: 'AI_LIMIT',
    })
    expect(readRecipeWithAi).not.toHaveBeenCalled()
    expect(recordAiRead).not.toHaveBeenCalled()
  })

  it.each([
    ['fails', new Error('Gateway down')],
    [
      'takes too long',
      Object.assign(new Error('The operation timed out.'), {
        name: 'TimeoutError',
      }),
    ],
  ])('says when AI couldn’t read the page because it %s', async (_, error) => {
    jest.mocked(readRecipeWithAi).mockRejectedValue(error)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('Chili', pageUrl)).resolves.toEqual({
      warning: "AI couldn't read this page just now.",
      reason: 'AI_FAILED',
    })
  })

  it('says AI reading isn’t available when AI Gateway turns the model away', async () => {
    jest.mocked(readRecipeWithAi).mockRejectedValue(TURNED_AWAY as never)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('Chili', pageUrl)).resolves.toEqual({
      warning: "AI reading isn't available right now.",
      reason: 'AI_UNAVAILABLE',
    })
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('RECIPE_AI_MODEL'),
      TURNED_AWAY,
    )
  })

  it('has nothing to say when the page has no recipe', async () => {
    jest.mocked(readRecipeWithAi).mockResolvedValue(undefined as never)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('Our trip', pageUrl)).resolves.toEqual({})
  })

  it('looks up pages read before for the person, and keeps what the server reads for anyone', async () => {
    const { cache } = await optionsFor(7)
    const found = { id: 3, urls: [], recipe: {}, method: 'markup' } as never
    const entry = {
      urls: [pageUrl.href],
      recipe: {} as never,
      method: 'ai' as const,
    }

    await cache?.lookup([pageUrl.href])
    await cache?.addUrls(found, ['https://chili.example.com/other'])
    await cache?.save(entry)

    expect(findImport).toHaveBeenCalledWith([pageUrl.href], 7)
    expect(addImportUrls).toHaveBeenCalledWith(found, [
      'https://chili.example.com/other',
    ])
    // Read by the server, so without who asked
    expect(saveImport).toHaveBeenCalledWith(entry, undefined)
  })

  it('treats a cache that fails as empty, so imports still work', async () => {
    jest.mocked(findImport).mockRejectedValue(new Error('Database down'))
    jest.mocked(saveImport).mockRejectedValue(new Error('Database down'))
    const { cache } = await optionsFor()

    await expect(
      cache?.lookup(['https://a.example.com/']),
    ).resolves.toBeUndefined()
    await expect(
      cache?.save({ urls: [], recipe: {} as never, method: 'markup' }),
    ).resolves.toBeUndefined()
  })

  describe('pages sent from a browser', () => {
    const page = {
      url: pageUrl.href,
      html: '<title>Grandma’s Chili</title>',
      text: 'Grandma’s Chili\n- 1 lb beans',
    }

    it('reads the page sent instead of downloading it', async () => {
      await importPageFor(7, page)

      const { url, options } = lastImport()
      expect(url).toBe(page.url)
      await expect(options.fetchPage?.(page.url)).resolves.toEqual({
        html: page.html,
        url: pageUrl,
      })
    })

    it('keeps what’s read from it saying who sent it, without tying its links to what was read before', async () => {
      await importPageFor(7, page)
      const { cache } = lastImport().options
      const found = { id: 3, urls: [], recipe: {}, method: 'markup' } as never
      const entry = {
        urls: [page.url],
        recipe: {} as never,
        method: 'ai' as const,
      }

      await cache?.lookup([page.url])
      await cache?.addUrls(found, ['https://chili.example.com/other'])
      await cache?.save(entry)

      expect(findImport).toHaveBeenCalledWith([page.url], 7)
      expect(addImportUrls).not.toHaveBeenCalled()
      expect(saveImport).toHaveBeenCalledWith(entry, 7)
    })

    it('reads the text the browser sent, for AI and without it', async () => {
      jest.mocked(readRecipeWithAi).mockResolvedValue(undefined as never)
      await importPageFor(7, page)
      const { readText, readWithAi } = lastImport().options

      expect(readText?.(page.html)).toBe(page.text)
      await readWithAi?.(page.text, pageUrl)
      expect(readRecipeWithAi).toHaveBeenCalledWith(page.text, pageUrl, MODEL)
      expect(recordAiRead).toHaveBeenCalledWith(7)
    })

    it('cuts long text to what AI reads', async () => {
      await importPageFor(7, { ...page, text: 'x'.repeat(50_000) })

      const text = lastImport().options.readText?.(page.html)

      expect(text?.length).toBeLessThan(41_000)
    })

    it('reads the markup sent when there’s no text', async () => {
      const html = '<body><p>Chili for a crowd</p></body>'
      await importPageFor(7, { url: page.url, html, text: ' ' })

      expect(lastImport().options.readText?.(html)).toBe('Chili for a crowd')
    })

    it('follows a pin to its recipe like a pasted link', async () => {
      const pin = 'https://www.pinterest.com/pin/123/'

      await importPageFor(7, { ...page, url: pin })

      // Downloaded by the server, so what it reads is kept as the server's
      const { url, options } = lastImport()
      expect(url).toBe(pin)
      expect(options.fetchPage).toBeUndefined()
      await options.cache?.save({
        urls: [],
        recipe: {} as never,
        method: 'markup',
      })
      expect(saveImport).toHaveBeenCalledWith(expect.anything(), undefined)
    })
  })

  describe('importPhotosFor', () => {
    const PHOTOS = [{ type: 'image/jpeg' as const, data: '/9j/page' }]
    const READ = {
      title: 'Chili',
      description: '',
      tags: [],
      ingredients: [{ text: '1 lb beans' }],
      steps: [{ text: 'Simmer.' }],
    }

    it('reads the photos with the chosen model, counting the read', async () => {
      jest.mocked(readRecipeFromPhotos).mockResolvedValue(READ)
      jest.mocked(photoImport).mockReturnValue({
        ok: true,
        recipe: {} as never,
        warnings: [],
        found: true,
      })

      const result = await importPhotosFor(7, PHOTOS)

      expect(readRecipeFromPhotos).toHaveBeenCalledWith(PHOTOS, MODEL)
      expect(recordAiRead).toHaveBeenCalledWith(7)
      expect(photoImport).toHaveBeenCalledWith(READ)
      expect(result).toMatchObject({ ok: true })
    })

    it('reads them with a model of their own when one is chosen', async () => {
      process.env.RECIPE_PHOTO_MODEL = PHOTO_MODEL
      jest.mocked(readRecipeFromPhotos).mockResolvedValue(READ)

      await importPhotosFor(7, PHOTOS)
      expect(readRecipeFromPhotos).toHaveBeenCalledWith(PHOTOS, PHOTO_MODEL)

      // Pages keep theirs
      jest
        .mocked(readRecipeWithAi)
        .mockResolvedValue({ title: 'Chili' } as never)
      const { readWithAi } = await optionsFor(7)
      await readWithAi?.('Chili', pageUrl)
      expect(readRecipeWithAi).toHaveBeenCalledWith('Chili', pageUrl, MODEL)
    })

    it('can read photos without AI reading pages', async () => {
      delete process.env.RECIPE_AI_MODEL
      process.env.RECIPE_PHOTO_MODEL = PHOTO_MODEL
      jest.mocked(readRecipeFromPhotos).mockResolvedValue(READ)

      await importPhotosFor(7, PHOTOS)

      expect(readRecipeFromPhotos).toHaveBeenCalledWith(PHOTOS, PHOTO_MODEL)
      const { readWithAi } = await optionsFor()
      expect(readWithAi).toBeUndefined()
    })

    it('isn’t offered until a model is chosen', async () => {
      delete process.env.RECIPE_AI_MODEL

      await expect(importPhotosFor(7, PHOTOS)).resolves.toMatchObject({
        ok: false,
        error: 'AI_UNAVAILABLE',
      })
      expect(readRecipeFromPhotos).not.toHaveBeenCalled()
    })

    it('stops at the daily limit, which pages share', async () => {
      jest.mocked(countAiReads).mockResolvedValue(AI_READS_PER_DAY)

      await expect(importPhotosFor(7, PHOTOS)).resolves.toMatchObject({
        ok: false,
        error: 'AI_LIMIT',
      })
      expect(recordAiRead).not.toHaveBeenCalled()
      expect(readRecipeFromPhotos).not.toHaveBeenCalled()
    })

    it('says when the photos show no recipe', async () => {
      jest.mocked(readRecipeFromPhotos).mockImplementation(async () => {})

      await expect(importPhotosFor(7, PHOTOS)).resolves.toMatchObject({
        ok: false,
        error: 'NOT_A_RECIPE',
        message: expect.stringContaining("couldn't find a recipe"),
      })
      // Photos without a recipe still count
      expect(recordAiRead).toHaveBeenCalledWith(7)
    })

    it('says when AI couldn’t be reached', async () => {
      jest.mocked(readRecipeFromPhotos).mockRejectedValue(new Error('Down'))

      await expect(importPhotosFor(7, PHOTOS)).resolves.toMatchObject({
        ok: false,
        error: 'AI_FAILED',
      })
    })

    it('doesn’t ask to try again when AI Gateway turns the model away', async () => {
      jest.mocked(readRecipeFromPhotos).mockRejectedValue(TURNED_AWAY as never)

      await expect(importPhotosFor(7, PHOTOS)).resolves.toEqual({
        ok: false,
        error: 'AI_UNAVAILABLE',
        message: "Reading recipes from photos isn't available right now.",
      })
      // With what to check, for whoever runs Feast Planner
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('RECIPE_PHOTO_MODEL'),
        TURNED_AWAY,
      )
    })
  })
})

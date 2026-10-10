/** @jest-environment node */
import { readRecipeWithAi } from './ai-reader'
import {
  countAiReads,
  findImport,
  recordAiRead,
  saveImport,
} from './import-cache'
import { importRecipeFor } from './import-for-user'
import { type ImportOptions, importRecipe } from './import-recipe'
import { AI_READS_PER_DAY } from '@/constants'

jest.mock('server-only', () => ({}))
jest.mock('./ai-reader', () => ({ readRecipeWithAi: jest.fn() }))
jest.mock('./import-cache', () => ({
  addImportUrls: jest.fn(),
  countAiReads: jest.fn(),
  findImport: jest.fn(),
  recordAiRead: jest.fn(),
  saveImport: jest.fn(),
}))
jest.mock('./import-recipe', () => ({ importRecipe: jest.fn() }))

const pageUrl = new URL('https://chili.example.com/grandma')

// What importRecipeFor hands the importer for this person
async function optionsFor(userId = 7): Promise<ImportOptions> {
  await importRecipeFor(userId, pageUrl.href)
  const [, options] = jest.mocked(importRecipe).mock.calls.at(-1) ?? []
  return options ?? {}
}

const MODEL = 'anthropic/claude-haiku-5.5'

beforeEach(() => {
  process.env.RECIPE_AI_MODEL = MODEL
  jest.mocked(countAiReads).mockResolvedValue(0)
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  delete process.env.RECIPE_AI_MODEL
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

    await expect(readWithAi?.('<p>Chili</p>', pageUrl)).resolves.toEqual({
      recipe,
    })
    expect(readRecipeWithAi).toHaveBeenCalledWith(
      '<p>Chili</p>',
      pageUrl,
      MODEL,
    )
    expect(recordAiRead).toHaveBeenCalledWith(7)
  })

  it('stops reading at the day’s limit', async () => {
    jest.mocked(countAiReads).mockResolvedValue(AI_READS_PER_DAY)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('<p>Chili</p>', pageUrl)).resolves.toEqual({
      warning: `AI reads up to ${AI_READS_PER_DAY} pages a day for each person, and you've reached that today.`,
    })
    expect(readRecipeWithAi).not.toHaveBeenCalled()
    expect(recordAiRead).not.toHaveBeenCalled()
  })

  it('says when AI couldn’t read the page', async () => {
    jest.mocked(readRecipeWithAi).mockRejectedValue(new Error('Gateway down'))
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('<p>Chili</p>', pageUrl)).resolves.toEqual({
      warning: "AI couldn't read this page just now.",
    })
  })

  it('has nothing to say when the page has no recipe', async () => {
    jest.mocked(readRecipeWithAi).mockResolvedValue(undefined as never)
    const { readWithAi } = await optionsFor()

    await expect(readWithAi?.('<p>Our trip</p>', pageUrl)).resolves.toEqual({})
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
})

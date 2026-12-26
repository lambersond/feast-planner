/** @jest-environment node */
import { saveDraft } from './draft-service'
import { quickAdd } from './quick-add'
import { AI_READS_PER_DAY } from '@/constants'
import { recipeService } from '@/server/recipe'
import { type AiProblemCode, importPageFor } from '@/server/recipe-import'
import type { RecipeInput } from '@/schemas/recipe-schema'

jest.mock('server-only', () => ({}))
jest.mock('./draft-service', () => ({ saveDraft: jest.fn() }))
jest.mock('@/server/recipe', () => ({
  recipeService: { findSavedFromSource: jest.fn(), createRecipe: jest.fn() },
}))
jest.mock('@/server/recipe-import', () => ({ importPageFor: jest.fn() }))

const PAGE = {
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
}

const RECIPE: RecipeInput = {
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Example',
  imageUrl: '',
  prepTime: 10,
  cookTime: 20,
  totalTime: 30,
  servings: 4,
  calories: 0,
  tags: ['soup'],
  ingredients: [{ quantity: '2 lb', name: 'tomatoes' }],
  steps: [{ text: 'Simmer.' }],
  public: false,
}

function imported(
  changes: Partial<RecipeInput> = {},
  warnings: string[] = [],
  aiProblem?: { error: AiProblemCode; message: string },
) {
  jest.mocked(importPageFor).mockResolvedValue({
    ok: true,
    recipe: { ...RECIPE, ...changes },
    warnings,
    found: true,
    ...(aiProblem && { aiProblem }),
  })
}

const TEXT_WARNING =
  'Read from the page’s text, so check the ingredients and steps.'

beforeEach(() => {
  jest
    .mocked(recipeService.findSavedFromSource)
    .mockImplementation(async () => {})
  jest
    .mocked(recipeService.createRecipe)
    .mockImplementation(async (_user, data) => ({
      ...data,
      id: 41,
      authorId: 7,
    }))
  jest.mocked(saveDraft).mockImplementation(async (_user, recipe) => ({
    id: 9,
    title: recipe.title,
    sourceUrl: recipe.sourceUrl,
    sourceName: recipe.sourceName,
    warnings: [],
    updatedAt: '2026-10-18T12:00:00.000Z',
  }))
})

describe('server/recipe-draft/quick-add', () => {
  it('saves a whole recipe straight away, as a private one', async () => {
    imported({ public: true })

    await expect(quickAdd(7, PAGE)).resolves.toEqual({
      status: 'added',
      recipe: { id: 41, title: 'Tomato Soup' },
    })
    expect(importPageFor).toHaveBeenCalledWith(7, PAGE)
    expect(recipeService.createRecipe).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ title: 'Tomato Soup', public: false }),
    )
    expect(saveDraft).not.toHaveBeenCalled()
  })

  it('doesn’t save a recipe twice', async () => {
    imported()
    jest
      .mocked(recipeService.findSavedFromSource)
      .mockResolvedValue({ id: 3, title: 'Mum’s Tomato Soup' })

    await expect(quickAdd(7, PAGE)).resolves.toEqual({
      status: 'saved',
      recipe: { id: 3, title: 'Mum’s Tomato Soup' },
    })
    expect(recipeService.createRecipe).not.toHaveBeenCalled()
  })

  it.each([
    ['its steps', { steps: [] }, ['No steps found']],
    ['its ingredients', { ingredients: [] }, ['No ingredients found']],
  ])(
    'keeps a recipe without %s as a draft, with the import’s warnings',
    async (_, changes, problems) => {
      imported(changes, ['We couldn’t find the steps on this page.'])

      await expect(quickAdd(7, PAGE)).resolves.toEqual({
        status: 'draft',
        draft: { id: 9, title: 'Tomato Soup' },
        problems,
      })
      expect(saveDraft).toHaveBeenCalledWith(
        7,
        expect.objectContaining(changes),
        ['We couldn’t find the steps on this page.'],
      )
      expect(recipeService.createRecipe).not.toHaveBeenCalled()
    },
  )

  it('keeps a recipe that doesn’t pass as a draft, saying why', async () => {
    imported({ ingredients: [{ quantity: '2', name: ' ' }] })

    await expect(quickAdd(7, PAGE)).resolves.toMatchObject({
      status: 'draft',
      problems: ['Enter the ingredient'],
    })
  })

  it.each([
    ['no title', { title: ' ' }],
    ['no ingredients or steps', { ingredients: [], steps: [] }],
  ])('keeps nothing with %s', async (_, changes) => {
    imported(changes)

    await expect(quickAdd(7, PAGE)).resolves.toEqual({
      status: 'none',
      message: 'No recipe found on this page.',
    })
    expect(saveDraft).not.toHaveBeenCalled()
    expect(recipeService.createRecipe).not.toHaveBeenCalled()
  })

  it.each([
    [
      'AI_LIMIT',
      `Feast Planner can read up to ${AI_READS_PER_DAY} pages, photos and receipts a day with AI for you, and today's are used up. Try again tomorrow, or add it by hand in Feast Planner.`,
    ],
    [
      'AI_UNAVAILABLE',
      'Feast Planner can’t read this page right now: reading recipes with AI isn’t working. Try again later, or add it by hand.',
    ],
    ['AI_FAILED', 'Feast Planner couldn’t read this page just now. Try again.'],
  ] as const)(
    'says what stopped AI, %s, rather than that there’s no recipe',
    async (error, message) => {
      imported({ ingredients: [], steps: [] }, ['AI was stopped.'], {
        error,
        message: 'AI was stopped.',
      })

      await expect(quickAdd(7, PAGE)).resolves.toEqual({
        status: 'failed',
        error,
        message,
      })
      expect(saveDraft).not.toHaveBeenCalled()
      expect(recipeService.createRecipe).not.toHaveBeenCalled()
    },
  )

  it('keeps what was read as a draft, even when AI was stopped', async () => {
    imported({ steps: [] }, ['AI was stopped.'], {
      error: 'AI_LIMIT',
      message: 'AI was stopped.',
    })

    await expect(quickAdd(7, PAGE)).resolves.toMatchObject({
      status: 'draft',
      problems: ['No steps found'],
    })
  })

  it('adds a recipe read from the page’s text, as any other', async () => {
    imported({}, [TEXT_WARNING])

    await expect(quickAdd(7, PAGE)).resolves.toEqual({
      status: 'added',
      recipe: { id: 41, title: 'Tomato Soup' },
    })
  })

  it('keeps a recipe read from the page’s text as a draft when it doesn’t pass', async () => {
    imported({ ingredients: [{ quantity: '2', name: ' ' }] }, [TEXT_WARNING])

    await expect(quickAdd(7, PAGE)).resolves.toMatchObject({
      status: 'draft',
      problems: ['Enter the ingredient'],
    })
    expect(saveDraft).toHaveBeenCalledWith(7, expect.anything(), [TEXT_WARNING])
  })

  it('passes on why a page couldn’t be read', async () => {
    jest.mocked(importPageFor).mockResolvedValue({
      ok: false,
      error: 'REFUSED',
      message: 'That site turned Feast Planner away.',
    })

    await expect(quickAdd(7, PAGE)).resolves.toEqual({
      status: 'failed',
      error: 'REFUSED',
      message: 'That site turned Feast Planner away.',
    })
  })
})

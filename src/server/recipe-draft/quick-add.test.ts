/** @jest-environment node */
import { saveDraft } from './draft-service'
import { quickAdd } from './quick-add'
import { recipeService } from '@/server/recipe'
import { importPageFor } from '@/server/recipe-import'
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

function imported(changes: Partial<RecipeInput> = {}, warnings: string[] = []) {
  jest.mocked(importPageFor).mockResolvedValue({
    ok: true,
    recipe: { ...RECIPE, ...changes },
    warnings,
    found: true,
  })
}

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

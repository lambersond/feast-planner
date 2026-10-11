/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import * as recipeService from './recipe-service'
import prismaClient from '@/lib/prisma'
import type { RecipeData } from '@/schemas/recipe-schema'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const AUTHOR = 7
const OTHER = 8

const data: RecipeData = {
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 180,
  tags: ['soup'],
  ingredients: [
    { quantity: '2 lbs', name: 'tomatoes' },
    { quantity: '', name: 'salt', section: 'To finish' },
  ],
  steps: [{ text: 'Roast.' }, { text: 'Blend.', section: '' }],
  public: false,
}

function storedRecipe(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    authorId: AUTHOR,
    title: 'Tomato Soup',
    description: undefined,
    sourceUrl: 'https://soup.example.com/tomato',
    sourceName: undefined,
    imageUrl: '',
    prepTime: 10,
    cookTime: 30,
    totalTime: 40,
    servings: 4,
    public: false,
    tags: ['soup'],
    createdAt: new Date(),
    updatedAt: new Date(),
    ingredients: [
      { id: 1, recipeId: 1, position: 0, quantity: '2 lbs', name: 'tomatoes' },
    ],
    steps: [{ id: 1, recipeId: 1, position: 0, text: 'Roast.' }],
    ...overrides,
  } as never
}

beforeEach(() => {
  mockReset(prisma)
})

describe('server/recipe/recipe-service', () => {
  describe('getRecipe', () => {
    it('shows the author their private recipe, without database nulls', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1, AUTHOR)).resolves.toEqual({
        id: 1,
        authorId: AUTHOR,
        title: 'Tomato Soup',
        description: '',
        sourceUrl: 'https://soup.example.com/tomato',
        sourceName: '',
        imageUrl: '',
        prepTime: 10,
        cookTime: 30,
        totalTime: 40,
        servings: 4,
        calories: 0,
        public: false,
        tags: ['soup'],
        ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
        steps: [{ text: 'Roast.' }],
      })
    })

    it("hides someone else's private recipe", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1, OTHER)).resolves.toBeUndefined()
      await expect(recipeService.getRecipe(1)).resolves.toBeUndefined()
    })

    it('shows public recipes to anyone', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe({ public: true }))

      await expect(recipeService.getRecipe(1)).resolves.toMatchObject({
        id: 1,
        public: true,
      })
    })
  })

  describe('createRecipe', () => {
    it('saves ingredients and steps in order and saves it for the author', async () => {
      prisma.recipe.create.mockResolvedValue(storedRecipe())

      await recipeService.createRecipe(AUTHOR, data)

      const { ingredients } = data
      const columns = Object.fromEntries(
        Object.entries(data).filter(
          ([key]) => key !== 'ingredients' && key !== 'steps',
        ),
      )
      expect(prisma.recipe.create).toHaveBeenCalledWith({
        data: {
          ...columns,
          author: { connect: { id: AUTHOR } },
          savedBy: { connect: { id: AUTHOR } },
          ingredients: {
            create: [
              { position: 0, ...ingredients[0], section: undefined },
              { position: 1, ...ingredients[1] },
            ],
          },
          steps: {
            create: [
              { position: 0, text: 'Roast.', section: undefined },
              { position: 1, text: 'Blend.', section: undefined },
            ],
          },
        },
        include: expect.any(Object),
      })
    })

    it('refuses a public recipe once the limit is reached', async () => {
      prisma.recipe.count.mockResolvedValue(3)

      await expect(
        recipeService.createRecipe(AUTHOR, { ...data, public: true }),
      ).resolves.toMatchObject({ error: 'PUBLIC_LIMIT_REACHED' })
      expect(prisma.recipe.create).not.toHaveBeenCalled()
    })

    it('allows a public recipe under the limit', async () => {
      prisma.recipe.count.mockResolvedValue(2)
      prisma.recipe.create.mockResolvedValue(storedRecipe({ public: true }))

      await expect(
        recipeService.createRecipe(AUTHOR, { ...data, public: true }),
      ).resolves.toMatchObject({ public: true })
    })
  })

  describe('updateRecipe', () => {
    it("refuses to change someone else's recipe", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(
        recipeService.updateRecipe(OTHER, 1, data),
      ).resolves.toMatchObject({ error: 'NOT_FOUND' })
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('replaces ingredients and steps', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockResolvedValue(storedRecipe())

      await recipeService.updateRecipe(AUTHOR, 1, data)

      expect(prisma.recipe.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            ingredients: { deleteMany: {}, create: expect.any(Array) },
            steps: { deleteMany: {}, create: expect.any(Array) },
          }),
        }),
      )
    })

    it('refuses to make a recipe public once the limit is reached', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.count.mockResolvedValue(3)

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...data, public: true }),
      ).resolves.toMatchObject({ error: 'PUBLIC_LIMIT_REACHED' })
      expect(prisma.recipe.count).toHaveBeenCalledWith({
        where: { authorId: AUTHOR, public: true, id: { not: 1 } },
      })
    })

    it('still lets an already public recipe be edited', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe({ public: true }))
      prisma.recipe.update.mockResolvedValue(storedRecipe({ public: true }))
      prisma.recipe.count.mockResolvedValue(5)

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...data, public: true }),
      ).resolves.toMatchObject({ public: true })
      expect(prisma.recipe.count).not.toHaveBeenCalled()
    })
  })

  describe('deleteRecipe', () => {
    it('deletes the author’s recipe', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(AUTHOR, 1)).resolves.toBe(true)
      expect(prisma.recipe.delete).toHaveBeenCalledWith({ where: { id: 1 } })
    })

    it("refuses to delete someone else's recipe", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(OTHER, 1)).resolves.toBe(false)
      expect(prisma.recipe.delete).not.toHaveBeenCalled()
    })
  })

  it('finds a recipe the user already saved from the same link', async () => {
    prisma.recipe.findFirst.mockResolvedValue({ id: 3, title: 'Soup' } as never)

    await expect(
      recipeService.findSavedFromSource(AUTHOR, 'https://soup.example.com/a'),
    ).resolves.toEqual({ id: 3, title: 'Soup' })
    await expect(
      recipeService.findSavedFromSource(AUTHOR, ''),
    ).resolves.toBeUndefined()
  })
})

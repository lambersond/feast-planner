/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { quickAdd } from '../quick-add'
import prismaClient from '@/lib/prisma'
import { importPageFor } from '@/server/recipe-import'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('next/server', () => ({ after: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
// Reading the page is the import's own business: only what it found matters
jest.mock('@/server/recipe-import', () => ({ importPageFor: jest.fn() }))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const PAGE = {
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
}

// What the page's markup said, as a whole recipe someone tried to make public
const FOUND: RecipeInput = {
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
  public: true,
}

beforeEach(() => {
  mockReset(prisma)
  prisma.$transaction.mockImplementation((async (
    write: (tx: typeof prisma) => unknown,
  ) => write(prisma)) as never)
})

describe('a recipe the extension adds from a page', () => {
  it('is saved marked imported from the site, and private', async () => {
    jest.mocked(importPageFor).mockResolvedValue({
      ok: true,
      recipe: FOUND,
      warnings: [],
      found: true,
    })
    prisma.recipe.create.mockImplementation((async ({
      data,
    }: {
      data: object
    }) => ({
      id: 41,
      authorId: 7,
      ...data,
      ingredients: [],
      steps: [],
    })) as never)

    await expect(quickAdd(7, PAGE)).resolves.toMatchObject({
      status: 'added',
      recipe: { id: 41, title: 'Tomato Soup' },
    })

    expect(prisma.recipe.create.mock.calls[0][0].data).toMatchObject({
      sourceUrl: 'https://soup.example.com/tomato',
      imported: true,
      public: false,
    })
  })
})

/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  addImportUrls,
  countAiReads,
  findImport,
  recordAiRead,
  saveImport,
} from './import-cache'
import prismaClient from '@/lib/prisma'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const SOUP: RecipeInput = {
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 40,
  servings: 4,
  tags: ['soup'],
  ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
  steps: [{ text: 'Roast.' }],
  public: false,
}

const URL_A = 'https://soup.example.com/tomato'
const URL_B = 'https://pinterest.com/pin/1'

beforeEach(() => {
  mockReset(prisma)
})

describe('server/recipe-import/import-cache', () => {
  describe('findImport', () => {
    it('finds a fresh import of the page by any of its links', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe: { ...SOUP, reader: 2 },
        method: 'AI',
      } as never)
      const now = new Date('2027-04-10T12:00:00Z')

      await expect(findImport([URL_A, URL_B], now)).resolves.toEqual({
        id: 3,
        urls: [URL_A],
        // Kept before recipes had calories, it still reads, with none
        recipe: { ...SOUP, calories: 0 },
        method: 'ai',
      })
      expect(prisma.recipeImport.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            urls: { hasSome: [URL_A, URL_B] },
            readAt: { gte: new Date('2027-01-10T12:00:00Z') },
          },
          orderBy: { readAt: 'desc' },
        }),
      )
    })

    it.each([
      ['an importer that didn’t say which it was', SOUP],
      ['an older importer', { ...SOUP, reader: 1 }],
    ])('reads the page again when it was read by %s', async (_by, recipe) => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe,
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A])).resolves.toBeUndefined()
    })

    it('reuses a page read by a newer importer', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe: { ...SOUP, reader: 3 },
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A])).resolves.toMatchObject({
        recipe: { title: 'Tomato Soup' },
      })
    })

    it('reads the page again when what was kept isn’t a recipe', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe: { title: '', reader: 2 },
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A])).resolves.toBeUndefined()
    })

    it('doesn’t look without links', async () => {
      await expect(findImport([])).resolves.toBeUndefined()
      expect(prisma.recipeImport.findFirst).not.toHaveBeenCalled()
    })
  })

  describe('saveImport', () => {
    it('keeps a page read for the first time', async () => {
      // Prisma finds nothing
      prisma.recipeImport.findFirst.mockResolvedValue(undefined as never)

      await saveImport({ urls: [URL_A], recipe: SOUP, method: 'markup' })

      expect(prisma.recipeImport.create).toHaveBeenCalledWith({
        data: {
          urls: [URL_A],
          // Saying which importer read it, so a later one can read it again
          recipe: { ...SOUP, reader: 2 },
          method: 'MARKUP',
          readAt: expect.any(Date),
        },
        select: { id: true },
      })
    })

    it('brings an earlier import of the page up to date', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_B],
      } as never)

      await saveImport({ urls: [URL_A, URL_B], recipe: SOUP, method: 'ai' })

      expect(prisma.recipeImport.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: {
          urls: [URL_B, URL_A],
          recipe: { ...SOUP, reader: 2 },
          method: 'AI',
          readAt: expect.any(Date),
        },
        select: { id: true },
      })
      expect(prisma.recipeImport.create).not.toHaveBeenCalled()
    })
  })

  describe('addImportUrls', () => {
    const found = {
      id: 3,
      urls: [URL_A],
      recipe: SOUP,
      method: 'markup' as const,
    }

    it('adds only the new links, leaving when it was read alone', async () => {
      await addImportUrls(found, [URL_A, URL_B])

      expect(prisma.recipeImport.update).toHaveBeenCalledWith({
        where: { id: 3 },
        data: { urls: { push: [URL_B] } },
        select: { id: true },
      })
    })

    it('does nothing when every link is known', async () => {
      await addImportUrls(found, [URL_A])

      expect(prisma.recipeImport.update).not.toHaveBeenCalled()
    })
  })

  it('counts and records AI reads for a person', async () => {
    prisma.aiPageRead.count.mockResolvedValue(4)
    const since = new Date('2026-10-09T12:00:00Z')

    await expect(countAiReads(7, since)).resolves.toBe(4)
    await recordAiRead(7)

    expect(prisma.aiPageRead.count).toHaveBeenCalledWith({
      where: { userId: 7, createdAt: { gte: since } },
    })
    expect(prisma.aiPageRead.create).toHaveBeenCalledWith({
      data: { userId: 7 },
    })
  })
})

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
        recipe: { ...SOUP, reader: 3 },
        method: 'AI',
        fromBrowser: false,
      } as never)
      const now = new Date('2027-04-10T12:00:00Z')

      await expect(findImport([URL_A, URL_B], 7, now)).resolves.toEqual({
        id: 3,
        urls: [URL_A],
        // Kept before recipes had calories, it still reads, with none
        recipe: { ...SOUP, calories: 0 },
        method: 'ai',
        // The server read it, so it's reused for anyone
        trusted: true,
      })
      expect(prisma.recipeImport.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            urls: { hasSome: [URL_A, URL_B] },
            readAt: { gte: new Date('2027-01-10T12:00:00Z') },
            OR: [{ fromBrowser: false }, { sentById: 7 }],
          },
          orderBy: { readAt: 'desc' },
        }),
      )
    })

    it('finds what the server read before what someone else’s browser sent since, under one of its links', async () => {
      const read = (id: number, fromBrowser: boolean, sentById?: number) => ({
        id,
        urls: [URL_A],
        recipe: { ...SOUP, reader: 3 },
        method: 'AI',
        fromBrowser,
        sentById,
      })
      // The latest of them is what someone else's browser sent
      prisma.recipeImport.findFirst.mockImplementation((async ({
        where,
      }: {
        where: { OR?: unknown }
      }) => (where.OR ? read(3, false) : read(4, true, 8))) as never)

      await expect(findImport([URL_A], 7)).resolves.toMatchObject({
        id: 3,
        trusted: true,
      })
    })

    it.each([
      ['the person’s own browser', 7, true],
      ['someone else’s browser', 8, false],
      ['the browser of someone who has since left', undefined, false],
    ])(
      'says whether a page sent from %s is reused as it is',
      async (_, sentById, trusted) => {
        prisma.recipeImport.findFirst.mockResolvedValue({
          id: 3,
          urls: [URL_A],
          recipe: { ...SOUP, reader: 3 },
          method: 'MARKUP',
          fromBrowser: true,
          sentById,
        } as never)

        await expect(findImport([URL_A], 7)).resolves.toMatchObject({
          trusted,
        })
      },
    )

    it.each([
      ['an importer that didn’t say which it was', SOUP],
      ['an older importer', { ...SOUP, reader: 1 }],
      ['the importer before this one', { ...SOUP, reader: 2 }],
    ])('reads the page again when it was read by %s', async (_by, recipe) => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe,
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A], 7)).resolves.toBeUndefined()
    })

    it('reuses a page read by a newer importer', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe: { ...SOUP, reader: 4 },
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A], 7)).resolves.toMatchObject({
        recipe: { title: 'Tomato Soup' },
      })
    })

    it('reads the page again when what was kept isn’t a recipe', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue({
        id: 3,
        urls: [URL_A],
        recipe: { title: '', reader: 3 },
        method: 'MARKUP',
      } as never)

      await expect(findImport([URL_A], 7)).resolves.toBeUndefined()
    })

    it('doesn’t look without links', async () => {
      await expect(findImport([], 7)).resolves.toBeUndefined()
      expect(prisma.recipeImport.findFirst).not.toHaveBeenCalled()
    })
  })

  describe('saveImport', () => {
    const DAY_MS = 86_400_000
    // An earlier import of the page, read so many days ago
    const earlier = (fromBrowser: boolean, daysAgo = 1, reader = 3) => ({
      id: 3,
      urls: [URL_B],
      readAt: new Date(Date.now() - daysAgo * DAY_MS),
      recipe: { ...SOUP, reader },
      fromBrowser,
    })

    // The imports kept, latest first, as Prisma finds the latest of them,
    // or of those the server read when it's asked for only those
    const kept = (...rows: ReturnType<typeof earlier>[]) =>
      prisma.recipeImport.findFirst.mockImplementation((async ({
        where,
      }: {
        where: { fromBrowser?: boolean }
      }) =>
        rows.find(
          row =>
            where.fromBrowser === undefined ||
            row.fromBrowser === where.fromBrowser,
        )) as never)

    it('keeps a page read for the first time', async () => {
      // Prisma finds nothing
      prisma.recipeImport.findFirst.mockResolvedValue(undefined as never)

      await saveImport({ urls: [URL_A], recipe: SOUP, method: 'markup' })

      expect(prisma.recipeImport.create).toHaveBeenCalledWith({
        data: {
          urls: [URL_A],
          // Saying which importer read it, so a later one can read it again
          recipe: { ...SOUP, reader: 3 },
          method: 'MARKUP',
          readAt: expect.any(Date),
          fromBrowser: false,
        },
        select: { id: true },
      })
    })

    it('keeps a page sent from a browser, saying who sent it', async () => {
      prisma.recipeImport.findFirst.mockResolvedValue(undefined as never)

      await saveImport({ urls: [URL_A], recipe: SOUP, method: 'ai' }, 7)

      expect(prisma.recipeImport.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          urls: [URL_A],
          method: 'AI',
          fromBrowser: true,
          sentBy: { connect: { id: 7 } },
        }),
        select: { id: true },
      })
    })

    it.each([
      [
        'what the server read replaces what a browser sent',
        true,
        undefined,
        { fromBrowser: false, sentBy: { disconnect: true } },
      ],
      [
        'what the server read replaces what it read before',
        false,
        undefined,
        { fromBrowser: false, sentBy: { disconnect: true } },
      ],
      [
        'what a browser sent replaces what one sent before',
        true,
        8,
        { fromBrowser: true, sentBy: { connect: { id: 8 } } },
      ],
    ])(
      'brings an earlier import of the page up to date: %s',
      async (_, wasFromBrowser, sentBy, sender) => {
        kept(earlier(wasFromBrowser))

        await saveImport(
          { urls: [URL_A, URL_B], recipe: SOUP, method: 'ai' },
          sentBy,
        )

        expect(prisma.recipeImport.update).toHaveBeenCalledWith({
          where: { id: 3 },
          data: {
            urls: [URL_B, URL_A],
            recipe: { ...SOUP, reader: 3 },
            method: 'AI',
            readAt: expect.any(Date),
            ...sender,
          },
          select: { id: true },
        })
        expect(prisma.recipeImport.create).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['replace what the server read', [earlier(false)]],
      [
        'go ahead of what the server read, through what another browser sent since',
        [{ ...earlier(true), id: 4, urls: [URL_A] }, earlier(false, 2)],
      ],
    ])('never lets what a browser sent %s', async (_, rows) => {
      kept(...rows)

      await saveImport({ urls: [URL_A, URL_B], recipe: SOUP, method: 'ai' }, 7)

      expect(prisma.recipeImport.update).not.toHaveBeenCalled()
      expect(prisma.recipeImport.create).not.toHaveBeenCalled()
    })

    it.each([
      ['too long ago to be reused', earlier(false, 91)],
      ['by an older importer', earlier(false, 1, 1)],
    ])(
      'lets what a browser sent replace what the server read %s',
      async (_, row) => {
        kept(row)

        await saveImport({ urls: [URL_A], recipe: SOUP, method: 'ai' }, 7)

        expect(prisma.recipeImport.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              fromBrowser: true,
              sentBy: { connect: { id: 7 } },
            }),
          }),
        )
      },
    )
  })

  describe('addImportUrls', () => {
    const found = {
      id: 3,
      urls: [URL_A],
      recipe: SOUP,
      method: 'markup' as const,
      trusted: true,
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

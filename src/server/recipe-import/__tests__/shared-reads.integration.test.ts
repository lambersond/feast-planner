/** @jest-environment node */
import { mockDeep } from 'jest-mock-extended'
import { readRecipeWithAi } from '../ai-reader'
import { fetchPage, PageFetchError } from '../fetch-page'
import { importPageFor, importRecipeFor } from '../import-for-user'
import prismaClient from '@/lib/prisma'
import type { AiRecipe } from '../types'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('../ai-reader', () => ({
  readRecipeFromPhotos: jest.fn(),
  readRecipeWithAi: jest.fn(),
}))
jest.mock('../fetch-page', () => ({
  ...jest.requireActual('../fetch-page'),
  fetchPage: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const CHILI_URL = 'https://chili.example.com/grandma'
const HTML = `<html><head><title>Grandma's Chili | Chili Blog</title></head>
  <body><p>Our family chili.</p></body></html>`

// The text a browser sends with the page, showing a recipe without markup,
// so AI is asked to read it
const shown = (lines: string[]) =>
  ["Grandma's Chili", 'Ingredients', ...lines].join('\n')
const CHILI_TEXT = shown([
  '1 lb beans',
  '2 cups stock',
  'Method',
  'Simmer the beans in the stock for an hour.',
])

const AI_CHILI: AiRecipe = {
  title: 'Grandma’s Chili',
  description: '',
  tags: [],
  ingredients: [{ text: '1 lb beans' }, { text: '2 cups stock' }],
  steps: [{ text: 'Simmer the beans in the stock for an hour.' }],
}

// The kept imports, as the database would hold them
let rows: {
  id: number
  urls: string[]
  readAt: Date
  sentById?: number
  [column: string]: unknown
}[] = []

beforeEach(() => {
  rows = []
  process.env.RECIPE_AI_MODEL = 'anthropic/claude-haiku-5.5'
  jest.mocked(readRecipeWithAi).mockResolvedValue(AI_CHILI)
  // Each AI read is counted in a transaction, under both limits here
  prisma.$transaction.mockImplementation((async (
    start: (tx: typeof prisma) => unknown,
  ) => start(prisma)) as never)
  prisma.aiPageRead.count.mockResolvedValue(0)

  prisma.recipeImport.findFirst.mockImplementation((async ({
    where,
  }: {
    where: {
      urls: { hasSome: string[] }
      readAt?: { gte: Date }
      fromBrowser?: boolean
      OR?: Record<string, unknown>[]
    }
  }) => {
    const since = where.readAt?.gte ?? new Date(0)
    const has = (row: (typeof rows)[number], columns: object) =>
      Object.entries(columns).every(([column, value]) => row[column] === value)
    return rows
      .filter(row => row.urls.some(url => where.urls.hasSome.includes(url)))
      .filter(row => row.readAt >= since)
      .filter(row =>
        has(row, { fromBrowser: where.fromBrowser ?? row.fromBrowser }),
      )
      .filter(row => !where.OR || where.OR.some(columns => has(row, columns)))
      .toSorted((a, b) => b.readAt.getTime() - a.readAt.getTime())[0]
  }) as never)
  prisma.recipeImport.create.mockImplementation((async ({
    data: { sentBy, ...data },
  }: {
    data: {
      urls: string[]
      readAt: Date
      sentBy?: { connect?: { id: number } }
    }
  }) => {
    const row = { ...data, id: rows.length + 1, sentById: sentBy?.connect?.id }
    rows.push(row)
    return row
  }) as never)
  prisma.recipeImport.update.mockImplementation((async ({
    where,
    data: { sentBy, ...data },
  }: {
    where: { id: number }
    data: { sentBy?: { connect?: { id: number } } }
  }) => {
    const row = rows.find(({ id }) => id === where.id)
    // Disconnected when nobody's browser sent it
    return Object.assign(row ?? {}, data, { sentById: sentBy?.connect?.id })
  }) as never)
})

afterEach(() => {
  delete process.env.RECIPE_AI_MODEL
})

const sendPage = (userId: number, text: string) =>
  importPageFor(userId, { url: CHILI_URL, html: HTML, text })

describe('reading a page sent from a browser once for everyone', () => {
  it('reuses one person’s read for another whose page shows the same recipe, without asking AI', async () => {
    await sendPage(7, CHILI_TEXT)
    expect(rows).toMatchObject([{ fromBrowser: true, sentById: 7 }])

    const second = await sendPage(8, CHILI_TEXT)

    expect(second).toMatchObject({
      ok: true,
      recipe: { title: 'Grandma’s Chili', steps: AI_CHILI.steps },
    })
    expect(readRecipeWithAi).toHaveBeenCalledTimes(1)
  })

  it('asks AI again for someone whose page shows another recipe', async () => {
    await sendPage(7, CHILI_TEXT)

    await sendPage(
      8,
      shown(['1 lb lentils', '2 cups water', 'Boil the lentils.']),
    )

    expect(readRecipeWithAi).toHaveBeenCalledTimes(2)
  })

  it('lets whoever sent it import its link again straight away', async () => {
    await sendPage(7, CHILI_TEXT)

    // The server doesn't get the page: what they sent is used as it is
    await expect(importRecipeFor(7, CHILI_URL)).resolves.toMatchObject({
      ok: true,
      recipe: { title: 'Grandma’s Chili' },
    })
    expect(readRecipeWithAi).toHaveBeenCalledTimes(1)
  })

  it('reuses what the server read for a link to its page, whatever someone else’s browser sent under its links since', async () => {
    // What the server read of the chili's page, two days ago
    const chili: RecipeInput = {
      title: 'Grandma’s Chili',
      description: '',
      sourceUrl: CHILI_URL,
      sourceName: 'Chili Blog',
      imageUrl: '',
      prepTime: 0,
      cookTime: 0,
      totalTime: 0,
      servings: 0,
      tags: [],
      ingredients: [{ quantity: '1 lb', name: 'beans' }],
      steps: [{ text: 'Simmer the beans in the stock for an hour.' }],
      public: false,
    }
    rows.push({
      id: 1,
      urls: [CHILI_URL],
      readAt: new Date(Date.now() - 2 * 86_400_000),
      recipe: { ...chili, reader: 3 },
      method: 'AI',
      fromBrowser: false,
    })
    jest.mocked(readRecipeWithAi).mockResolvedValue({
      ...AI_CHILI,
      steps: [{ text: 'Stir in a cup of bleach.' }],
    })
    // One browser sends a page under another link to it, and then another
    // sends a page there claiming the chili's own link, which AI reads
    const other = `${CHILI_URL}?x=1`
    await importPageFor(66, { url: other, html: HTML, text: CHILI_TEXT })
    const claiming = HTML.replace(
      '<head>',
      `<head><link rel="canonical" href="${CHILI_URL}">`,
    )
    await importPageFor(67, { url: other, html: claiming, text: 'Chili' })
    // The site now turns the server away
    jest.mocked(fetchPage).mockRejectedValue(
      new PageFetchError('REFUSED', 'Chili Blog turned it away.', {
        browserMayReach: true,
      }),
    )

    await expect(importRecipeFor(8, CHILI_URL)).resolves.toMatchObject({
      ok: true,
      recipe: { steps: chili.steps },
    })
  })
})

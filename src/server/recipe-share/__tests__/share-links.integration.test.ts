/** @jest-environment node */
import { createHash } from 'node:crypto'
import { Prisma, type PrismaClient } from '@prisma/client'
import { copy, del } from '@vercel/blob'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { after } from 'next/server'
import { addCopy, openShare, shareRecipe } from '../share-service'
import prismaClient from '@/lib/prisma'

jest.mock('server-only', () => ({}))
jest.mock('next/server', () => ({ after: jest.fn() }))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('@vercel/blob', () => ({
  copy: jest.fn(),
  del: jest.fn(),
  put: jest.fn(),
}))
jest.mock('@vercel/functions', () => ({
  dangerouslyDeleteBySrcImage: jest.fn(),
}))
// Who's in whose household doesn't matter to a recipe's maker
jest.mock('@/server/household/household-repository', () => ({
  findMembership: jest.fn(),
  findMembers: jest.fn(),
  readHousehold: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const SAM = 7
const JO = 8
const PHOTO =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/a-Xy7Qe2.jpg'
const COPIED =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/b-Pq3Rt8.jpg'

// Sam's recipe, as the database has it
const SOUP = {
  id: 1,
  authorId: SAM,
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: PHOTO,
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  calories: 180,
  public: false,
  imported: true,
  sharedBy: '',
  tags: ['soup'],
  ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
  steps: [{ text: 'Roast, then blend.' }],
}

// The link as it was kept, once made
const keptShare = () => prisma.recipeShare.create.mock.calls[0][0].data

beforeEach(() => {
  mockReset(prisma)
  jest.mocked(after).mockClear()
  process.env.NEXTAUTH_SECRET = 'a-long-random-session-secret'
  process.env.BLOB_STORE_ID = 'store_abc123'
  prisma.$transaction.mockImplementation((async (
    write: (tx: typeof prisma) => unknown,
  ) => write(prisma)) as never)
  prisma.recipe.findUnique.mockResolvedValue(SOUP as never)
  prisma.recipeShare.create.mockImplementation((async ({
    data,
  }: {
    data: { expiresAt: Date }
  }) => ({ expiresAt: data.expiresAt })) as never)
  // Sam's link, as opening it finds it once it's made
  prisma.recipeShare.findFirst.mockImplementation((async ({
    where,
  }: {
    where: { tokenHash?: string }
  }) => {
    const kept = prisma.recipeShare.create.mock.calls[0]?.[0].data
    if (!kept || where.tokenHash !== kept.tokenHash) return
    return { id: 30, ...kept, sharer: { name: 'Sam Smith' } }
  }) as never)
  // The photo on Sam's recipe, and Jo's photo counts so far
  prisma.recipeImage.findUnique.mockResolvedValue({
    id: 5,
    userId: SAM,
    recipeId: 1,
    bytes: 120_000,
  } as never)
  prisma.recipeImage.count.mockResolvedValue(0)
  prisma.$queryRaw.mockImplementation(((strings: TemplateStringsArray) =>
    Promise.resolve(
      strings.join('?').includes('AS kept') ? [{ kept: 0 }] : [{ bytes: 0 }],
    )) as never)
  prisma.recipeImage.create.mockResolvedValue({ id: 70 } as never)
  prisma.$executeRaw.mockResolvedValue(1)
  prisma.recipe.create.mockImplementation((async ({
    data,
  }: {
    data: object
  }) => ({ id: 55, ...data, ingredients: [], steps: [] })) as never)
  jest.mocked(copy).mockResolvedValue({ url: COPIED } as never)
  jest.mocked(del).mockResolvedValue()
})

afterEach(() => {
  delete process.env.NEXTAUTH_SECRET
  delete process.env.BLOB_STORE_ID
})

// Sam makes a link to their recipe, and gives its token
async function samShares() {
  const link = await shareRecipe(SAM, 1)
  if ('error' in link) throw new Error(link.message)
  return link.path.replace('/share/', '')
}

describe('a recipe shared with a link', () => {
  it('is found by its token’s hash alone, and shows the recipe as it was', async () => {
    const token = await samShares()

    expect(keptShare().tokenHash).toBe(
      createHash('sha256').update(token).digest('base64url'),
    )
    expect(JSON.stringify(keptShare())).not.toContain(token)
    await expect(openShare(token, JO)).resolves.toMatchObject({
      status: 'open',
      recipe: { title: 'Tomato Soup', imageUrl: PHOTO, sharedBy: 'Sam' },
      viewer: { is: 'new' },
    })
  })

  it('adds Jo a private copy, marked as Sam’s share and imported, with its own photo', async () => {
    const token = await samShares()

    await expect(addCopy(JO, token)).resolves.toEqual({ id: 55, added: true })

    expect(copy).toHaveBeenCalledWith(
      PHOTO,
      'recipe-photos/photo.jpg',
      expect.anything(),
    )
    const { data } = prisma.recipe.create.mock.calls[0][0]
    expect(data).toMatchObject({
      title: 'Tomato Soup',
      imageUrl: COPIED,
      public: false,
      imported: true,
      sharedBy: 'Sam',
      sharedFrom: { connect: { id: 30 } },
      author: { connect: { id: JO } },
      savedBy: { connect: { id: JO } },
      ingredients: { create: [expect.objectContaining({ name: 'tomatoes' })] },
    })
    // The copied photo, which waits for Jo, goes on Jo's copy
    const attached = prisma.$executeRaw.mock.calls.find(([strings]) =>
      (strings as TemplateStringsArray).join('?').includes('SET "recipeId"'),
    )
    expect(attached?.slice(1)).toEqual([55, 70, JO, 55])
  })

  it('gives Jo the copy added at once from another tab, deleting the photo copied for this one', async () => {
    const token = await samShares()
    prisma.recipe.findFirst
      .mockResolvedValueOnce(undefined as never)
      .mockResolvedValueOnce({ id: 54 } as never)
    prisma.recipe.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6',
      }),
    )

    await expect(addCopy(JO, token)).resolves.toEqual({ id: 54, added: false })

    expect(after).toHaveBeenCalledTimes(1)
  })
})

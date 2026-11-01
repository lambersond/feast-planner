/** @jest-environment node */
import { del } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { after } from 'next/server'
import * as recipeService from './recipe-service'
import prismaClient from '@/lib/prisma'
import {
  findMembers,
  findMembership,
} from '@/server/household/household-repository'
import type { RecipeData } from '@/schemas/recipe-schema'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('@vercel/blob', () => ({ del: jest.fn(), put: jest.fn() }))
jest.mock('@vercel/functions', () => ({
  dangerouslyDeleteBySrcImage: jest.fn(),
}))
jest.mock('next/server', () => ({ after: jest.fn() }))
jest.mock('@/server/household/household-repository', () => ({
  findMembership: jest.fn(),
  findMembers: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const AUTHOR = 7
const OTHER = 8
// In a household with the author, as Sam Smith
const MEMBER = 9
const HOUSEHOLD = 3

// The household the author, the member and `others` are in, in that order
function sharedHousehold(...others: { userId: number; name: string }[]) {
  jest.mocked(findMembership).mockResolvedValue({ householdId: HOUSEHOLD })
  jest.mocked(findMembers).mockResolvedValue({
    name: '',
    members: [
      { userId: AUTHOR, name: 'Alex Jones' },
      { userId: MEMBER, name: 'Sam Smith' },
      ...others,
    ].map(({ userId, name }) => ({ userId, user: { name, email: '' } })),
  })
}

// Who, of those asked about, saved the recipe
const savedBy = (...ids: number[]) =>
  prisma.user.findMany.mockResolvedValue(ids.map(id => ({ id })) as never)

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

// Photos people added, kept in Vercel Blob
const PHOTO =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/a.jpg'
const OLD_PHOTO =
  'https://abc123.public.blob.vercel-storage.com/recipe-photos/b.jpg'

type KeptPhoto = {
  id: number
  url: string
  userId?: number
  recipeId?: number
  deletedAt?: Date
}

// The photos Feast Planner keeps, found by their address or their recipe
function keep(...photos: KeptPhoto[]) {
  prisma.recipeImage.findUnique.mockImplementation((async ({
    where,
  }: {
    where: { url?: string; recipeId?: number }
  }) =>
    photos.find(photo =>
      where.url ? photo.url === where.url : photo.recipeId === where.recipeId,
    )) as never)
}

// What the recipe was saved with
const created = () => prisma.recipe.create.mock.calls[0][0].data
const updated = () => prisma.recipe.update.mock.calls[0][0].data

// The SQL run to change photos, with ? for each value
const photoSql = () =>
  prisma.$executeRaw.mock.calls.map(([strings, ...values]) => ({
    sql: (strings as TemplateStringsArray).join('?').replaceAll(/\s+/g, ' '),
    values,
  }))
const ran = (part: string) => photoSql().filter(({ sql }) => sql.includes(part))
const attaching = () => ran('SET "recipeId" = ?')
const detaching = () => ran('SET "recipeId" = NULL')
const claiming = () => ran('"deletedAt" = (now()')

// What the photo SQL changes: one row, unless `count` says otherwise
function changes(count: (sql: string) => number = () => 1) {
  prisma.$executeRaw.mockImplementation(((strings: TemplateStringsArray) =>
    Promise.resolve(count(strings.join('?')))) as never)
}

// Runs what was left for after the answer, as Next does once it's sent
const afterAnswer = () =>
  Promise.all(
    jest
      .mocked(after)
      .mock.calls.map(([task]) => (typeof task === 'function' ? task() : task)),
  )

// When the recipe's photo was looked up, by the recipe
const photoLookedUp = () => {
  const { calls, invocationCallOrder } = prisma.recipeImage.findUnique.mock
  return invocationCallOrder[
    calls.findIndex(([{ where }]) => where.recipeId !== undefined)
  ]
}

// A recipe as the library reads it, with who of those asked saved it
const listed = (
  id: number,
  authorId: number,
  savers: number[],
  overrides: Record<string, unknown> = {},
) => ({
  id,
  authorId,
  title: `Recipe ${id}`,
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  tags: [],
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  calories: 0,
  savedBy: savers.map(saver => ({ id: saver })),
  ...overrides,
})

beforeEach(() => {
  mockReset(prisma)
  // In no household until a test says otherwise
  jest.mocked(findMembership).mockReset()
  jest.mocked(findMembers).mockReset()
  savedBy()
  prisma.$transaction.mockImplementation((async (
    write: (tx: typeof prisma) => unknown,
  ) => write(prisma)) as never)
  jest.mocked(del).mockResolvedValue()
  jest.mocked(dangerouslyDeleteBySrcImage).mockResolvedValue()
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

    it('shows a member the private recipe someone in their household made, saying whose', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1, MEMBER)).resolves.toMatchObject({
        id: 1,
        authorId: AUTHOR,
        addedBy: 'Alex',
      })
      // Asked which of the household saved it
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { id: { in: [AUTHOR, MEMBER] }, recipes: { some: { id: 1 } } },
        select: { id: true },
      })
    })

    it('shows a member a recipe someone in their household saved, by the first of them to join', async () => {
      sharedHousehold({ userId: 10, name: 'Jo' })
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER }),
      )
      savedBy(10, AUTHOR)

      await expect(recipeService.getRecipe(1, MEMBER)).resolves.toMatchObject({
        addedBy: 'Alex',
      })
    })

    it('says nothing of whose it is when the person saved it too', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER }),
      )
      savedBy(AUTHOR, MEMBER)

      const recipe = await recipeService.getRecipe(1, MEMBER)

      expect(recipe).toMatchObject({ id: 1 })
      expect(recipe).not.toHaveProperty('addedBy')
    })

    it('says nothing of whose a public recipe is when nobody in the household has it', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER, public: true }),
      )

      const recipe = await recipeService.getRecipe(1, MEMBER)

      expect(recipe).toMatchObject({ id: 1, authorId: OTHER })
      expect(recipe).not.toHaveProperty('addedBy')
    })

    it('hides a private recipe nobody in the household made or saved', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER }),
      )

      await expect(recipeService.getRecipe(1, MEMBER)).resolves.toBeUndefined()
    })

    it('hides a private recipe from anyone signed out, without a household to look for', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1)).resolves.toBeUndefined()
      expect(findMembership).not.toHaveBeenCalled()
    })

    it('shows the person a private recipe they saved, made by someone else', async () => {
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER }),
      )
      savedBy(MEMBER)

      const recipe = await recipeService.getRecipe(1, MEMBER)

      expect(recipe).toMatchObject({ id: 1 })
      expect(recipe).not.toHaveProperty('addedBy')
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { in: [MEMBER] } }),
        }),
      )
    })
  })

  describe('getLibrary', () => {
    it('lists the recipes the person saved, oldest first, with the fields lists show', async () => {
      prisma.recipe.findMany.mockResolvedValue([
        listed(1, AUTHOR, [AUTHOR], {
          calories: undefined,
          sourceName: undefined,
        }),
      ] as never)

      await expect(recipeService.getLibrary(AUTHOR)).resolves.toEqual([
        {
          id: 1,
          authorId: AUTHOR,
          title: 'Recipe 1',
          sourceUrl: '',
          sourceName: '',
          imageUrl: '',
          public: false,
          tags: [],
          prepTime: 0,
          cookTime: 0,
          totalTime: 0,
          calories: 0,
        },
      ])
      expect(prisma.recipe.findMany).toHaveBeenCalledWith({
        where: { savedBy: { some: { id: { in: [AUTHOR] } } } },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          title: true,
          sourceUrl: true,
          sourceName: true,
          imageUrl: true,
          public: true,
          authorId: true,
          tags: true,
          prepTime: true,
          cookTime: true,
          totalTime: true,
          calories: true,
          savedBy: { where: { id: { in: [AUTHOR] } }, select: { id: true } },
        },
      })
    })

    it('lists every recipe anyone in the household saved, saying whose', async () => {
      sharedHousehold({ userId: 10, name: 'Jo' })
      prisma.recipe.findMany.mockResolvedValue([
        listed(1, AUTHOR, [AUTHOR]),
        listed(2, MEMBER, [MEMBER]),
        listed(3, OTHER, [10]),
        listed(4, MEMBER, [MEMBER, AUTHOR]),
      ] as never)

      const library = await recipeService.getLibrary(AUTHOR)

      expect(library.map(recipe => [recipe.id, recipe.addedBy])).toEqual([
        [1, undefined],
        [2, 'Sam'],
        [3, 'Jo'],
        [4, undefined],
      ])
      expect(library[0]).not.toHaveProperty('addedBy')
      // Each once, however many of them saved it
      expect(prisma.recipe.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { savedBy: { some: { id: { in: [AUTHOR, MEMBER, 10] } } } },
        }),
      )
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

    it.each([
      ['edit', false],
      ['make public', true],
    ])(
      'refuses to let a member %s a recipe they can see but didn’t make',
      async (_, makePublic) => {
        sharedHousehold()
        prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

        await expect(
          recipeService.updateRecipe(MEMBER, 1, {
            ...data,
            public: makePublic,
          }),
        ).resolves.toMatchObject({ error: 'NOT_FOUND' })
        expect(prisma.recipe.update).not.toHaveBeenCalled()
      },
    )

    it('refuses to let a member make another’s public recipe private', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe({ public: true }))

      await expect(
        recipeService.updateRecipe(MEMBER, 1, { ...data, public: false }),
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
      expect(prisma.recipe.delete).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { id: true },
      })
    })

    it("refuses to delete someone else's recipe", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(OTHER, 1)).resolves.toBe(false)
      expect(prisma.recipe.delete).not.toHaveBeenCalled()
    })

    it('refuses to let a member delete a recipe they can see but didn’t make', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(MEMBER, 1)).resolves.toBe(false)
      expect(prisma.recipe.delete).not.toHaveBeenCalled()
    })
  })

  describe('photos', () => {
    beforeEach(() => {
      prisma.recipe.create.mockResolvedValue(storedRecipe())
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockResolvedValue(storedRecipe())
      changes()
    })

    it('puts the person’s own waiting photo on the new recipe', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl: PHOTO })

      expect(created()).toMatchObject({ imageUrl: PHOTO })
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 5, AUTHOR, 1] },
      ])
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('puts a photo on only while it’s still the author’s, kept and on no other recipe', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl: PHOTO })

      const [{ sql }] = attaching()
      expect(sql).toContain('"id" = ? AND "userId" = ?')
      expect(sql).toContain('"deletedAt" IS NULL')
      expect(sql).toContain('("recipeId" IS NULL OR "recipeId" = ?)')
    })

    it('saves the new recipe without the photo when another save took it first', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })
      changes(() => 0)

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl: PHOTO })

      expect(prisma.recipe.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { imageUrl: '' },
        include: expect.any(Object),
      })
    })

    it.each([
      ['someone else’s photo', { id: 5, url: PHOTO, userId: OTHER }, PHOTO],
      [
        'a photo that was deleted',
        { id: 5, url: PHOTO, userId: AUTHOR, deletedAt: new Date() },
        PHOTO,
      ],
      [
        'a photo already on another recipe',
        { id: 5, url: PHOTO, userId: AUTHOR, recipeId: 2 },
        PHOTO,
      ],
      [
        'a Blob file Feast Planner doesn’t keep',
        { id: 5, url: OLD_PHOTO, userId: AUTHOR },
        PHOTO,
      ],
      [
        'someone else’s photo with a dot after its host',
        { id: 5, url: PHOTO, userId: OTHER },
        PHOTO.replace('.com/', '.com./'),
      ],
      [
        'someone else’s photo with that dot written as %2E',
        { id: 5, url: PHOTO, userId: OTHER },
        PHOTO.replace('.com/', '.com%2E/'),
      ],
    ])('drops %s', async (_, photo, imageUrl) => {
      keep(photo)

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl })

      expect(created()).toMatchObject({ imageUrl: '' })
      expect(attaching()).toHaveLength(0)
    })

    it('keeps a link to another site’s photo as it is', async () => {
      const imageUrl = 'https://soup.example.com/tomato.jpg'

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl })

      expect(created()).toMatchObject({ imageUrl })
      expect(attaching()).toHaveLength(0)
      expect(prisma.recipeImage.findUnique).not.toHaveBeenCalled()
    })

    it('keeps the photo already on the recipe when it’s edited', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR, recipeId: 1 })

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })

      expect(updated()).toMatchObject({ imageUrl: PHOTO })
      expect(detaching()).toEqual([
        { sql: expect.stringContaining('"id" <> ?'), values: [1, 5] },
      ])
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 5, AUTHOR, 1] },
      ])
      expect(after).not.toHaveBeenCalled()
    })

    it('saves the recipe, so saves of it at once take turns, then swaps its photo', async () => {
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: AUTHOR },
      )

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })

      // Off before the new one goes on, as a recipe has one photo
      expect(photoSql().map(({ values }) => values)).toEqual([
        [1, 5],
        [1, 5, AUTHOR, 1],
      ])
      expect(prisma.recipe.update.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.$executeRaw.mock.invocationCallOrder[0],
      )
    })

    it('saves the edit without the new photo when another save took it first', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })
      changes(sql => (sql.includes('SET "recipeId" = ?') ? 0 : 1))

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })

      expect(updated()).toMatchObject({ imageUrl: PHOTO })
      expect(prisma.recipe.update).toHaveBeenLastCalledWith({
        where: { id: 1 },
        data: { imageUrl: '' },
        include: expect.any(Object),
      })
    })

    it('keeps the recipe’s photo when the new one is taken before it’s put on', async () => {
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: AUTHOR },
      )
      // The cleanup or another save takes photo 5 once it's been checked
      prisma.$executeRaw.mockImplementation(((
        strings: TemplateStringsArray,
        ...values: unknown[]
      ) =>
        Promise.resolve(
          strings.join('?').includes('SET "recipeId" = ?') && values[1] === 5
            ? 0
            : 1,
        )) as never)

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })
      await afterAnswer()

      expect(attaching().map(({ values }) => values)).toEqual([
        [1, 5, AUTHOR, 1],
        [1, 4, AUTHOR, 1],
      ])
      expect(prisma.recipe.update).toHaveBeenLastCalledWith({
        where: { id: 1 },
        data: { imageUrl: OLD_PHOTO },
        include: expect.any(Object),
      })
      expect(after).not.toHaveBeenCalled()
      expect(del).not.toHaveBeenCalled()
    })

    it('drops a photo on another recipe when one without a photo is edited', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR, recipeId: 2 })

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })

      expect(updated()).toMatchObject({ imageUrl: '' })
      expect(detaching()).toEqual([{ sql: expect.any(String), values: [1] }])
      expect(attaching()).toHaveLength(0)
    })

    it.each([
      [
        'the photo it replaced',
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, deletedAt: new Date() },
      ],
      [
        'a photo now on another recipe',
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 2 },
      ],
      ['someone else’s photo', { id: 4, url: OLD_PHOTO, userId: OTHER }],
    ])(
      'keeps the recipe’s photo when a form still showing %s is saved',
      async (_, stale) => {
        keep(stale, { id: 5, url: PHOTO, userId: AUTHOR, recipeId: 1 })

        await recipeService.updateRecipe(AUTHOR, 1, {
          ...data,
          title: 'Roast Tomato Soup',
          imageUrl: OLD_PHOTO,
        })

        expect(updated()).toMatchObject({
          title: 'Roast Tomato Soup',
          imageUrl: PHOTO,
        })
        expect(attaching()).toEqual([
          { sql: expect.any(String), values: [1, 5, AUTHOR, 1] },
        ])
        expect(after).not.toHaveBeenCalled()
        await afterAnswer()
        expect(del).not.toHaveBeenCalled()
      },
    )

    it('deletes a replaced photo once the new one is saved', async () => {
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: AUTHOR },
      )

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: PHOTO })
      await afterAnswer()

      expect(updated()).toMatchObject({ imageUrl: PHOTO })
      expect(claiming()).toEqual([{ sql: expect.any(String), values: [4] }])
      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
      expect(dangerouslyDeleteBySrcImage).toHaveBeenCalledWith(OLD_PHOTO)
      // Looked up while it's still on the recipe, and deleted once it's off
      expect(photoLookedUp()).toBeLessThan(
        prisma.recipe.update.mock.invocationCallOrder[0],
      )
      expect(jest.mocked(del).mock.invocationCallOrder[0]).toBeGreaterThan(
        prisma.recipe.update.mock.invocationCallOrder[0],
      )
    })

    it('deletes a removed photo once the recipe is saved without it', async () => {
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })

      await recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: '' })
      await afterAnswer()

      expect(updated()).toMatchObject({ imageUrl: '' })
      expect(detaching()).toEqual([{ sql: expect.any(String), values: [1] }])
      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
      expect(photoLookedUp()).toBeLessThan(
        prisma.recipe.update.mock.invocationCallOrder[0],
      )
      expect(jest.mocked(del).mock.invocationCallOrder[0]).toBeGreaterThan(
        prisma.recipe.update.mock.invocationCallOrder[0],
      )
    })

    it('answers before the replaced photo is deleted, as Blob can take minutes to give up', async () => {
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: '' }),
      ).resolves.toMatchObject({ id: 1 })

      expect(del).not.toHaveBeenCalled()
      await afterAnswer()
      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
    })

    it('keeps the photo when the save fails', async () => {
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })
      prisma.recipe.update.mockRejectedValue(new Error('Database is down'))

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...data, imageUrl: '' }),
      ).rejects.toThrow('Database is down')
      expect(after).not.toHaveBeenCalled()
      expect(del).not.toHaveBeenCalled()
    })

    it('deletes a deleted recipe’s photo once the recipe is gone', async () => {
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })

      await expect(recipeService.deleteRecipe(AUTHOR, 1)).resolves.toBe(true)
      expect(del).not.toHaveBeenCalled()
      await afterAnswer()

      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
      expect(dangerouslyDeleteBySrcImage).toHaveBeenCalledWith(OLD_PHOTO)
      expect(photoLookedUp()).toBeLessThan(
        prisma.recipe.delete.mock.invocationCallOrder[0],
      )
      expect(jest.mocked(del).mock.invocationCallOrder[0]).toBeGreaterThan(
        prisma.recipe.delete.mock.invocationCallOrder[0],
      )
    })

    it('still deletes the recipe when its photo can’t be deleted yet', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {})
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })
      jest.mocked(del).mockRejectedValue(new Error('Blob is down'))

      await expect(recipeService.deleteRecipe(AUTHOR, 1)).resolves.toBe(true)
      await afterAnswer()

      // Put back on no recipe, for the daily cleanup to try again
      expect(ran('SET "deletedAt" = NULL')).toEqual([
        { sql: expect.any(String), values: [4] },
      ])
      expect(console.error).toHaveBeenCalled()
    })
  })

  describe('setRecipePhoto', () => {
    const setPhoto = (url = PHOTO, userId = AUTHOR) =>
      recipeService.setRecipePhoto(userId, 1, url)

    beforeEach(() => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockResolvedValue(storedRecipe({ imageUrl: PHOTO }))
      changes()
    })

    it('puts the person’s own waiting photo on their recipe, changing nothing else', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await expect(setPhoto()).resolves.toMatchObject({
        id: 1,
        imageUrl: PHOTO,
        ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
      })

      expect(prisma.recipe.update).toHaveBeenCalledTimes(1)
      expect(prisma.recipe.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { imageUrl: PHOTO },
        include: expect.any(Object),
      })
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 5, AUTHOR, 1] },
      ])
      expect(after).not.toHaveBeenCalled()
    })

    it('changes the recipe first, so saves of it take turns, then puts the photo on', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await setPhoto()

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(prisma.recipe.update.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.$executeRaw.mock.invocationCallOrder[0],
      )
    })

    it('puts a photo on only while it’s still the author’s, kept and on no other recipe', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await setPhoto()

      const [{ sql }] = attaching()
      expect(sql).toContain('"id" = ? AND "userId" = ?')
      expect(sql).toContain('"deletedAt" IS NULL')
      expect(sql).toContain('("recipeId" IS NULL OR "recipeId" = ?)')
    })

    it("refuses to change someone else's recipe", async () => {
      keep({ id: 5, url: PHOTO, userId: OTHER })

      await expect(setPhoto(PHOTO, OTHER)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(prisma.$transaction).not.toHaveBeenCalled()
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('refuses to let a member put a photo on a recipe they can see but didn’t make', async () => {
      sharedHousehold()
      keep({ id: 5, url: PHOTO, userId: MEMBER })

      await expect(setPhoto(PHOTO, MEMBER)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(prisma.$transaction).not.toHaveBeenCalled()
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it.each([
      ['someone else’s photo', { id: 5, url: PHOTO, userId: OTHER }, PHOTO],
      [
        'a photo that was deleted',
        { id: 5, url: PHOTO, userId: AUTHOR, deletedAt: new Date() },
        PHOTO,
      ],
      [
        'a photo already on another recipe',
        { id: 5, url: PHOTO, userId: AUTHOR, recipeId: 2 },
        PHOTO,
      ],
      [
        'a Blob file Feast Planner doesn’t keep',
        { id: 5, url: OLD_PHOTO, userId: AUTHOR },
        PHOTO,
      ],
      [
        'someone else’s photo with a dot after its host',
        { id: 5, url: PHOTO, userId: OTHER },
        PHOTO.replace('.com/', '.com./'),
      ],
      [
        'a link to another site’s photo',
        { id: 5, url: PHOTO, userId: AUTHOR },
        'https://soup.example.com/tomato.jpg',
      ],
    ])('refuses %s, changing nothing', async (_, photo, url) => {
      keep(photo)

      await expect(setPhoto(url)).resolves.toEqual({
        error: 'PHOTO_REFUSED',
        message:
          'That photo can’t be added to this recipe. Try adding it again.',
      })
      expect(prisma.$transaction).not.toHaveBeenCalled()
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('changes nothing when another save or the cleanup takes the photo first', async () => {
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: AUTHOR },
      )
      changes(sql => (sql.includes('SET "recipeId" = ?') ? 0 : 1))

      await expect(setPhoto()).resolves.toMatchObject({
        error: 'PHOTO_REFUSED',
      })

      // Thrown out of the transaction, so the database undoes it all
      await expect(prisma.$transaction.mock.results[0].value).rejects.toThrow()
      await afterAnswer()
      expect(after).not.toHaveBeenCalled()
      expect(del).not.toHaveBeenCalled()
    })

    it('lets a database failure through rather than refusing the photo', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })
      prisma.recipe.update.mockRejectedValue(new Error('database down'))

      await expect(setPhoto()).rejects.toThrow('database down')

      expect(after).not.toHaveBeenCalled()
    })

    it('replaces the recipe’s photo, deleting it once the answer is sent', async () => {
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: AUTHOR },
      )

      await setPhoto()

      // Off before the new one goes on, as a recipe has one photo
      expect(photoSql().map(({ values }) => values)).toEqual([
        [1, 5],
        [1, 5, AUTHOR, 1],
      ])
      expect(del).not.toHaveBeenCalled()
      await afterAnswer()
      expect(claiming()).toEqual([{ sql: expect.any(String), values: [4] }])
      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
    })

    it('takes the photo it already shows again, as a page trying again does', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR, recipeId: 1 })

      await expect(setPhoto()).resolves.toMatchObject({ imageUrl: PHOTO })

      expect(after).not.toHaveBeenCalled()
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

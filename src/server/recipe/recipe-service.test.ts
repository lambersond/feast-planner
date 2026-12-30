/** @jest-environment node */
import { Prisma, type PrismaClient } from '@prisma/client'
import { del } from '@vercel/blob'
import { dangerouslyDeleteBySrcImage } from '@vercel/functions'
import { mockDeep, mockReset } from 'jest-mock-extended'
import { after } from 'next/server'
import * as recipeService from './recipe-service'
import prismaClient from '@/lib/prisma'
import {
  findMembers,
  findMembership,
  readHousehold,
} from '@/server/household/household-repository'
import type { RecipeData } from '@/schemas/recipe-schema'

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
  readHousehold: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const AUTHOR = 7
const OTHER = 8
// In a household with the author, as Sam Smith
const MEMBER = 9
const HOUSEHOLD = 3

// A household's members, as the database has them
const members = (...people: { userId: number; name: string }[]) => ({
  name: '',
  members: people.map(({ userId, name }) => ({
    userId,
    user: { name, email: '' },
  })),
})

const ALEX = { userId: AUTHOR, name: 'Alex Jones' }
const SAM = { userId: MEMBER, name: 'Sam Smith' }

// The household the author, the member and `others` are in, in that order
function sharedHousehold(...others: { userId: number; name: string }[]) {
  jest.mocked(findMembership).mockResolvedValue({ householdId: HOUSEHOLD })
  jest.mocked(findMembers).mockResolvedValue(members(ALEX, SAM, ...others))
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
    {
      quantity: '1 cup',
      name: 'cream',
      section: 'To finish',
      swaps: ['plain yogurt'],
    },
  ],
  steps: [{ text: 'Roast.' }, { text: 'Blend.', section: '' }],
  public: false,
}

// Written by hand, with no link to a site
const handWritten: RecipeData = { ...data, sourceUrl: '', sourceName: '' }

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
    imported: false,
    sharedBy: '',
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

// A recipe as read with others, with who of those asked saved it
const withSavers = (
  id: number,
  savers: number[],
  overrides: Record<string, unknown> = {},
) =>
  ({
    ...(storedRecipe({ id, ...overrides }) as object),
    savedBy: savers.map(saver => ({ id: saver })),
  }) as never

beforeEach(() => {
  mockReset(prisma)
  // In no household until a test says otherwise
  jest.mocked(findMembership).mockReset()
  jest.mocked(findMembers).mockReset()
  // A member's change runs in turn with changes to the household
  jest
    .mocked(readHousehold)
    .mockReset()
    .mockImplementation((_householdId, read) => read(prisma))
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
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({
          ingredients: [
            {
              id: 1,
              position: 0,
              quantity: '2 lbs',
              name: 'tomatoes',
              swaps: [],
            },
            {
              id: 2,
              position: 1,
              quantity: '1 cup',
              name: 'cream',
              swaps: ['plain yogurt'],
            },
          ],
        }),
      )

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
        imported: false,
        tags: ['soup'],
        ingredients: [
          { quantity: '2 lbs', name: 'tomatoes' },
          { quantity: '1 cup', name: 'cream', swaps: ['plain yogurt'] },
        ],
        steps: [{ text: 'Roast.' }],
        editAs: 'maker',
      })
    })

    it("hides someone else's private recipe", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1, OTHER)).resolves.toBeUndefined()
      await expect(recipeService.getRecipe(1)).resolves.toBeUndefined()
    })

    it('shows public recipes to anyone, who can’t change them', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe({ public: true }))

      const recipe = await recipeService.getRecipe(1)

      expect(recipe).toMatchObject({ id: 1, public: true })
      expect(recipe).not.toHaveProperty('editAs')
    })

    it('shows a member the private recipe someone in their household made, saying whose', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.getRecipe(1, MEMBER)).resolves.toMatchObject({
        id: 1,
        authorId: AUTHOR,
        addedBy: 'Alex',
        editAs: 'member',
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

      const recipe = await recipeService.getRecipe(1, MEMBER)

      expect(recipe).toMatchObject({ addedBy: 'Alex' })
      // Only saved by the household, so its outside maker's to change
      expect(recipe).not.toHaveProperty('editAs')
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
      expect(recipe).not.toHaveProperty('editAs')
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

  describe('getRecipes', () => {
    it('reads them in one query, with which of the household saved each, as getRecipe sees each', async () => {
      sharedHousehold()
      prisma.recipe.findMany.mockResolvedValue([
        // The member's own, another member's, and one a member saved
        withSavers(1, [MEMBER], { authorId: MEMBER }),
        withSavers(2, [AUTHOR]),
        withSavers(3, [AUTHOR], { authorId: OTHER }),
      ])

      const recipes = await recipeService.getRecipes([1, 2, 3], MEMBER)

      expect(prisma.recipe.findMany).toHaveBeenCalledTimes(1)
      expect(prisma.recipe.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: [1, 2, 3] } },
          include: expect.objectContaining({
            savedBy: {
              where: { id: { in: [AUTHOR, MEMBER] } },
              select: { id: true },
            },
          }),
        }),
      )
      expect(
        recipes.map(({ id, addedBy, editAs }) => ({ id, addedBy, editAs })),
      ).toEqual([
        { id: 1, addedBy: undefined, editAs: 'maker' },
        { id: 2, addedBy: 'Alex', editAs: 'member' },
        { id: 3, addedBy: 'Alex', editAs: undefined },
      ])
      // Whose each is was read with them, not a query a recipe
      expect(prisma.user.findMany).not.toHaveBeenCalled()
    })

    it('leaves out a private recipe nobody in the household made or saved, keeping a public one', async () => {
      prisma.recipe.findMany.mockResolvedValue([
        withSavers(1, [], { authorId: OTHER }),
        withSavers(2, [], { authorId: OTHER, public: true }),
      ])

      const recipes = await recipeService.getRecipes([1, 2], MEMBER)

      expect(recipes.map(recipe => recipe.id)).toEqual([2])
    })

    it('reads nothing for no recipes', async () => {
      await expect(recipeService.getRecipes([], MEMBER)).resolves.toEqual([])
      expect(prisma.recipe.findMany).not.toHaveBeenCalled()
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
          editAs: 'maker',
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

    it('lists every recipe anyone in the household saved, saying whose and how they can change it', async () => {
      sharedHousehold({ userId: 10, name: 'Jo' })
      prisma.recipe.findMany.mockResolvedValue([
        listed(1, AUTHOR, [AUTHOR]),
        listed(2, MEMBER, [MEMBER]),
        listed(3, OTHER, [10]),
        listed(4, MEMBER, [MEMBER, AUTHOR]),
      ] as never)

      const library = await recipeService.getLibrary(AUTHOR)

      expect(
        library.map(recipe => [recipe.id, recipe.addedBy, recipe.editAs]),
      ).toEqual([
        [1, undefined, 'maker'],
        [2, 'Sam', 'member'],
        // Jo only saved it: its maker isn't in the household
        [3, 'Jo', undefined],
        [4, undefined, 'member'],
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
          imported: true,
          author: { connect: { id: AUTHOR } },
          savedBy: { connect: { id: AUTHOR } },
          ingredients: {
            create: [
              { position: 0, ...ingredients[0], section: undefined },
              { position: 1, ...ingredients[1] },
              { position: 2, ...ingredients[2] },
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

    it.each([
      [
        'a link to the site it came from',
        'https://soup.example.com/tomato',
        true,
      ],
      ['no link, as one read from photos or written by hand', '', false],
    ])(
      'marks a recipe saved with %s as imported or not',
      async (_, sourceUrl, imported) => {
        prisma.recipe.create.mockResolvedValue(storedRecipe({ imported }))

        await expect(
          recipeService.createRecipe(AUTHOR, { ...data, sourceUrl }),
        ).resolves.toMatchObject({ imported, editAs: 'maker' })
        expect(created()).toMatchObject({ sourceUrl, imported })
      },
    )

    it('refuses to make a recipe imported from a site public', async () => {
      await expect(
        recipeService.createRecipe(AUTHOR, { ...data, public: true }),
      ).resolves.toEqual({
        error: 'STAYS_PRIVATE',
        message: 'Recipes imported from a site can’t be made public.',
      })
      expect(prisma.recipe.count).not.toHaveBeenCalled()
      expect(prisma.recipe.create).not.toHaveBeenCalled()
    })

    it('refuses a public recipe once the limit is reached', async () => {
      prisma.recipe.count.mockResolvedValue(3)

      await expect(
        recipeService.createRecipe(AUTHOR, { ...handWritten, public: true }),
      ).resolves.toMatchObject({ error: 'PUBLIC_LIMIT_REACHED' })
      expect(prisma.recipe.create).not.toHaveBeenCalled()
    })

    it('allows a public recipe under the limit', async () => {
      prisma.recipe.count.mockResolvedValue(2)
      prisma.recipe.create.mockResolvedValue(storedRecipe({ public: true }))

      await expect(
        recipeService.createRecipe(AUTHOR, { ...handWritten, public: true }),
      ).resolves.toMatchObject({ public: true })
      expect(created()).toMatchObject({ public: true, imported: false })
    })
  })

  describe('updateRecipe', () => {
    it("treats someone else's recipe they can't see as not found", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(
        recipeService.updateRecipe(OTHER, 1, data),
      ).resolves.toMatchObject({ error: 'NOT_FOUND' })
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('replaces ingredients and steps for its maker, without looking up a household', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockResolvedValue(storedRecipe())

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, data),
      ).resolves.toMatchObject({ id: 1, editAs: 'maker' })

      expect(prisma.recipe.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            ingredients: { deleteMany: {}, create: expect.any(Array) },
            steps: { deleteMany: {}, create: expect.any(Array) },
          }),
        }),
      )
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(findMembership).not.toHaveBeenCalled()
    })

    it('lets a member edit a recipe someone in their household made, in turn with changes to the household', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockResolvedValue(
        storedRecipe({ title: 'Roast Tomato Soup' }),
      )

      await expect(
        recipeService.updateRecipe(MEMBER, 1, {
          ...data,
          title: 'Roast Tomato Soup',
        }),
      ).resolves.toMatchObject({
        title: 'Roast Tomato Soup',
        addedBy: 'Alex',
        editAs: 'member',
      })

      expect(updated()).toMatchObject({ title: 'Roast Tomato Soup' })
      expect(readHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      // Its members read again in turn, in the transaction the save is in
      expect(findMembers).toHaveBeenLastCalledWith(HOUSEHOLD, prisma)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it.each([
      ['private', false, true],
      ['public', true, false],
    ])(
      'keeps a member’s save from making a %s recipe public or private',
      async (_, wasPublic, asked) => {
        sharedHousehold()
        prisma.recipe.findUnique.mockResolvedValue(
          storedRecipe({ public: wasPublic }),
        )
        prisma.recipe.update.mockResolvedValue(
          storedRecipe({ public: wasPublic }),
        )

        await expect(
          recipeService.updateRecipe(MEMBER, 1, {
            ...handWritten,
            public: asked,
          }),
        ).resolves.toMatchObject({ public: wasPublic })

        // Not written at all, so it stays as its maker last saved it, even
        // when they changed it while this save waited its turn
        expect(updated()).not.toHaveProperty('public')
        expect(prisma.recipe.count).not.toHaveBeenCalled()
      },
    )

    it.each([
      [
        'a recipe a member only saved, whose maker is outside the household',
        () => {
          sharedHousehold()
          savedBy(AUTHOR)
          return storedRecipe({ authorId: OTHER })
        },
      ],
      [
        "someone else's public recipe",
        () => storedRecipe({ authorId: OTHER, public: true }),
      ],
    ])(
      'refuses to let anyone else change %s, which they can see',
      async (_, stored) => {
        prisma.recipe.findUnique.mockResolvedValue(stored())

        await expect(
          recipeService.updateRecipe(MEMBER, 1, data),
        ).resolves.toEqual({
          error: 'NOT_ALLOWED',
          message:
            'Only whoever made this recipe, or someone in their household, can change it.',
        })
        expect(readHousehold).not.toHaveBeenCalled()
        expect(prisma.recipe.update).not.toHaveBeenCalled()
      },
    )

    it('treats a recipe as not found for someone who left the household it’s in', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(
        recipeService.updateRecipe(MEMBER, 1, data),
      ).resolves.toMatchObject({ error: 'NOT_FOUND' })
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('changes nothing for a member who left while the save waited its turn', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      jest
        .mocked(findMembership)
        .mockResolvedValueOnce({ householdId: HOUSEHOLD })
        .mockResolvedValueOnce({ householdId: HOUSEHOLD })
      jest
        .mocked(findMembers)
        .mockResolvedValueOnce(members(ALEX, SAM))
        .mockResolvedValueOnce(members(ALEX))

      await expect(
        recipeService.updateRecipe(MEMBER, 1, data),
      ).resolves.toMatchObject({ error: 'NOT_FOUND' })
      expect(readHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('marks a recipe imported once it’s saved with a link to a site', async () => {
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ sourceUrl: '' }),
      )
      prisma.recipe.update.mockResolvedValue(storedRecipe({ imported: true }))

      await recipeService.updateRecipe(AUTHOR, 1, data)

      expect(updated()).toMatchObject({
        sourceUrl: 'https://soup.example.com/tomato',
        imported: true,
      })
    })

    it('keeps a recipe marked imported when its link is cleared', async () => {
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ imported: true }),
      )
      prisma.recipe.update.mockResolvedValue(
        storedRecipe({ sourceUrl: '', imported: true }),
      )

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, handWritten),
      ).resolves.toMatchObject({ sourceUrl: '', imported: true })

      expect(updated()).toMatchObject({ sourceUrl: '' })
      // Never written as false, so a save can't clear it
      expect(updated()).not.toHaveProperty('imported')
    })

    it.each([
      ['with its link', data],
      ['once its link is cleared', handWritten],
    ])(
      'refuses to make a recipe imported from a site public, %s',
      async (_, saving) => {
        prisma.recipe.findUnique.mockResolvedValue(
          storedRecipe({ imported: true }),
        )

        await expect(
          recipeService.updateRecipe(AUTHOR, 1, { ...saving, public: true }),
        ).resolves.toEqual({
          error: 'STAYS_PRIVATE',
          message: 'Recipes imported from a site can’t be made public.',
        })
        expect(prisma.recipe.update).not.toHaveBeenCalled()
      },
    )

    it('refuses, changing nothing, when another save marked it imported after it was checked', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.update.mockRejectedValue(
        new Prisma.PrismaClientUnknownRequestError(
          'new row for relation "Recipe" violates check constraint "Recipe_imported_not_public"',
          { clientVersion: '6' },
        ),
      )

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...handWritten, public: true }),
      ).resolves.toEqual({
        error: 'STAYS_PRIVATE',
        message: 'Recipes imported from a site can’t be made public.',
      })
    })

    it('refuses to make a copy someone shared public, and keeps who shared it', async () => {
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ sourceUrl: '', sharedBy: 'Sam' }),
      )

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...handWritten, public: true }),
      ).resolves.toEqual({
        error: 'STAYS_PRIVATE',
        message: 'Copies shared with you can’t be made public.',
      })
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('saves other changes to a copy someone shared, still saying who', async () => {
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ sourceUrl: '', sharedBy: 'Sam' }),
      )
      prisma.recipe.update.mockResolvedValue(
        storedRecipe({ sourceUrl: '', sharedBy: 'Sam' }),
      )

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, handWritten),
      ).resolves.toMatchObject({ sharedBy: 'Sam', public: false })
      // Never written by a save, so a save can't clear it
      expect(updated()).not.toHaveProperty('sharedBy')
    })

    it('refuses to make a recipe public once the limit is reached', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())
      prisma.recipe.count.mockResolvedValue(3)

      await expect(
        recipeService.updateRecipe(AUTHOR, 1, { ...handWritten, public: true }),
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
        recipeService.updateRecipe(AUTHOR, 1, { ...handWritten, public: true }),
      ).resolves.toMatchObject({ public: true })
      expect(prisma.recipe.count).not.toHaveBeenCalled()
    })
  })

  describe('deleteRecipe', () => {
    it('deletes the author’s recipe', async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(
        recipeService.deleteRecipe(AUTHOR, 1),
      ).resolves.toBeUndefined()
      expect(prisma.recipe.delete).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { id: true },
      })
    })

    it("treats someone else's recipe they can't see as not found", async () => {
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(OTHER, 1)).resolves.toMatchObject(
        { error: 'NOT_FOUND' },
      )
      expect(prisma.recipe.delete).not.toHaveBeenCalled()
    })

    it('refuses to let a member delete a recipe they can edit but didn’t make', async () => {
      sharedHousehold()
      prisma.recipe.findUnique.mockResolvedValue(storedRecipe())

      await expect(recipeService.deleteRecipe(MEMBER, 1)).resolves.toEqual({
        error: 'NOT_ALLOWED',
        message: 'Only whoever made this recipe can delete it.',
      })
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

    it('puts a photo on only while it’s kept and still waiting for the person, or on this recipe', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await recipeService.createRecipe(AUTHOR, { ...data, imageUrl: PHOTO })

      const [{ sql }] = attaching()
      expect(sql).toContain('"id" = ? AND "deletedAt" IS NULL')
      expect(sql).toContain(
        '(("userId" = ? AND "recipeId" IS NULL) OR "recipeId" = ?)',
      )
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

      // Put back as it was, whoever added it
      expect(attaching().map(({ values }) => values)).toEqual([
        [1, 5, AUTHOR, 1],
        [1, 4],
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

    it('keeps the photo the maker added when a member edits their recipe', async () => {
      sharedHousehold()
      keep({ id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 })

      await recipeService.updateRecipe(MEMBER, 1, {
        ...data,
        title: 'Roast Tomato Soup',
        imageUrl: OLD_PHOTO,
      })
      await afterAnswer()

      expect(updated()).toMatchObject({ imageUrl: OLD_PHOTO })
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 4, MEMBER, 1] },
      ])
      expect(del).not.toHaveBeenCalled()
    })

    it('lets a member replace the photo the maker added with their own', async () => {
      sharedHousehold()
      keep(
        { id: 4, url: OLD_PHOTO, userId: AUTHOR, recipeId: 1 },
        { id: 5, url: PHOTO, userId: MEMBER },
      )

      await recipeService.updateRecipe(MEMBER, 1, { ...data, imageUrl: PHOTO })
      await afterAnswer()

      expect(updated()).toMatchObject({ imageUrl: PHOTO })
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 5, MEMBER, 1] },
      ])
      expect(del).toHaveBeenCalledWith(OLD_PHOTO, expect.anything())
    })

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

      await expect(
        recipeService.deleteRecipe(AUTHOR, 1),
      ).resolves.toBeUndefined()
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

      await expect(
        recipeService.deleteRecipe(AUTHOR, 1),
      ).resolves.toBeUndefined()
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

    it('puts a photo on only while it’s kept and still waiting for the person, or on this recipe', async () => {
      keep({ id: 5, url: PHOTO, userId: AUTHOR })

      await setPhoto()

      const [{ sql }] = attaching()
      expect(sql).toContain('"id" = ? AND "deletedAt" IS NULL')
      expect(sql).toContain(
        '(("userId" = ? AND "recipeId" IS NULL) OR "recipeId" = ?)',
      )
    })

    it("refuses to change someone else's recipe", async () => {
      keep({ id: 5, url: PHOTO, userId: OTHER })

      await expect(setPhoto(PHOTO, OTHER)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
      expect(prisma.$transaction).not.toHaveBeenCalled()
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('lets a member put their photo on a recipe someone in their household made', async () => {
      sharedHousehold()
      keep({ id: 5, url: PHOTO, userId: MEMBER })

      await expect(setPhoto(PHOTO, MEMBER)).resolves.toMatchObject({
        imageUrl: PHOTO,
        addedBy: 'Alex',
        editAs: 'member',
      })
      expect(attaching()).toEqual([
        { sql: expect.any(String), values: [1, 5, MEMBER, 1] },
      ])
      expect(readHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
    })

    it('refuses to let a member put a photo on a recipe they only saved', async () => {
      sharedHousehold()
      savedBy(AUTHOR)
      prisma.recipe.findUnique.mockResolvedValue(
        storedRecipe({ authorId: OTHER }),
      )
      keep({ id: 5, url: PHOTO, userId: MEMBER })

      await expect(setPhoto(PHOTO, MEMBER)).resolves.toMatchObject({
        error: 'NOT_ALLOWED',
      })
      expect(prisma.recipe.update).not.toHaveBeenCalled()
    })

    it('changes nothing for a member who left while the photo waited its turn', async () => {
      jest
        .mocked(findMembership)
        .mockResolvedValueOnce({ householdId: HOUSEHOLD })
        .mockResolvedValueOnce({ householdId: HOUSEHOLD })
      jest
        .mocked(findMembers)
        .mockResolvedValueOnce(members(ALEX, SAM))
        .mockResolvedValueOnce(members(ALEX))
      keep({ id: 5, url: PHOTO, userId: MEMBER })

      await expect(setPhoto(PHOTO, MEMBER)).resolves.toMatchObject({
        error: 'NOT_FOUND',
      })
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

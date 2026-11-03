/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import {
  asEditor,
  asHouseholdEditor,
  editingAs,
  householdOf,
  libraryRecipeIds,
  seenBy,
  visibleRecipeIds,
  whoseRecipe,
} from './recipe-access'
import prismaClient from '@/lib/prisma'
import {
  findMembers,
  findMembership,
  readHousehold,
} from '@/server/household/household-repository'
import type { PrismaClient } from '@prisma/client'

jest.mock('server-only', () => ({}))
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
jest.mock('@/server/household/household-repository', () => ({
  findMembership: jest.fn(),
  findMembers: jest.fn(),
  readHousehold: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const YOU = 7
const SAM = 8
const JO = 9
const HOUSEHOLD = 3

// The person is in a household with these members, in the order they joined
function inHousehold(...members: { userId: number; name: string }[]) {
  jest.mocked(findMembership).mockResolvedValue({ householdId: HOUSEHOLD })
  jest.mocked(findMembers).mockResolvedValue({
    name: '',
    members: members.map(({ userId, name }) => ({
      userId,
      user: { name, email: `${userId}@example.com` },
    })),
  })
}

// The recipes the database finds, by id
const found = (...ids: number[]) =>
  prisma.recipe.findMany.mockResolvedValue(ids.map(id => ({ id })) as never)

const searched = () => prisma.recipe.findMany.mock.calls[0][0]

beforeEach(() => {
  mockReset(prisma)
  // In no household until a test says otherwise
  jest.mocked(findMembership).mockReset()
  jest.mocked(findMembers).mockReset()
  jest.mocked(readHousehold).mockReset()
})

describe('server/recipe/recipe-access', () => {
  describe('householdOf', () => {
    it('is just the person when they’re in no household', async () => {
      await expect(householdOf(YOU)).resolves.toEqual([
        { userId: YOU, firstName: '' },
      ])
      expect(findMembers).not.toHaveBeenCalled()
    })

    it('is every member, in the order they joined, by first name', async () => {
      inHousehold(
        { userId: SAM, name: 'Sam Smith' },
        { userId: YOU, name: 'Alex Jones' },
        { userId: JO, name: '  Jo  ' },
      )

      await expect(householdOf(YOU)).resolves.toEqual([
        { userId: SAM, firstName: 'Sam' },
        { userId: YOU, firstName: 'Alex' },
        { userId: JO, firstName: 'Jo' },
      ])
      expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, prisma)
    })

    it('calls a member without a name “A member”', async () => {
      inHousehold(
        { userId: YOU, name: 'Alex' },
        { userId: SAM, name: '' },
        { userId: JO, name: ' ' },
      )

      const people = await householdOf(YOU)

      expect(people.map(person => person.firstName)).toEqual([
        'Alex',
        'A member',
        'A member',
      ])
    })

    it('is just the person when their household goes as it’s read', async () => {
      jest.mocked(findMembership).mockResolvedValue({ householdId: HOUSEHOLD })

      await expect(householdOf(YOU)).resolves.toEqual([
        { userId: YOU, firstName: '' },
      ])
    })
  })

  describe('visibleRecipeIds', () => {
    it('finds the public recipes and those the person made or saved', async () => {
      found(1, 3)

      await expect(visibleRecipeIds(YOU, [1, 2, 3])).resolves.toEqual(
        new Set([1, 3]),
      )
      expect(searched()).toEqual({
        where: {
          id: { in: [1, 2, 3] },
          OR: [
            { public: true },
            { authorId: { in: [YOU] } },
            { savedBy: { some: { id: { in: [YOU] } } } },
          ],
        },
        select: { id: true },
      })
    })

    it('finds those anyone in their household made or saved', async () => {
      inHousehold({ userId: SAM, name: 'Sam' }, { userId: YOU, name: 'Alex' })
      found(4)

      await expect(visibleRecipeIds(YOU, [4, 5])).resolves.toEqual(new Set([4]))
      expect(searched()?.where?.OR).toEqual([
        { public: true },
        { authorId: { in: [SAM, YOU] } },
        { savedBy: { some: { id: { in: [SAM, YOU] } } } },
      ])
    })

    it('reads the household and recipes in the transaction given', async () => {
      const tx = mockDeep<PrismaClient>()
      tx.recipe.findMany.mockResolvedValue([{ id: 2 }] as never)

      await expect(visibleRecipeIds(YOU, [2], tx)).resolves.toEqual(
        new Set([2]),
      )
      expect(findMembership).toHaveBeenCalledWith(YOU, tx)
      expect(prisma.recipe.findMany).not.toHaveBeenCalled()
    })

    it('reads the household’s members in the transaction too', async () => {
      const tx = mockDeep<PrismaClient>()
      tx.recipe.findMany.mockResolvedValue([])
      inHousehold({ userId: YOU, name: 'Alex' })

      await visibleRecipeIds(YOU, [2], tx)

      expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, tx)
    })

    it('finds none of no recipes without asking', async () => {
      await expect(visibleRecipeIds(YOU, [])).resolves.toEqual(new Set())
      expect(findMembership).not.toHaveBeenCalled()
      expect(prisma.recipe.findMany).not.toHaveBeenCalled()
    })
  })

  describe('libraryRecipeIds', () => {
    it('finds only those the person or their household saved, not others’ public ones', async () => {
      inHousehold({ userId: SAM, name: 'Sam' }, { userId: YOU, name: 'Alex' })
      found(4)

      await expect(libraryRecipeIds(YOU, [4, 5])).resolves.toEqual(new Set([4]))
      // As GET /api/user lists the library, which the app shows plans from
      expect(searched()).toEqual({
        where: {
          id: { in: [4, 5] },
          savedBy: { some: { id: { in: [SAM, YOU] } } },
        },
        select: { id: true },
      })
    })

    it('reads the household and recipes in the transaction given', async () => {
      const tx = mockDeep<PrismaClient>()
      tx.recipe.findMany.mockResolvedValue([])
      inHousehold({ userId: YOU, name: 'Alex' })

      await libraryRecipeIds(YOU, [2], tx)

      expect(findMembership).toHaveBeenCalledWith(YOU, tx)
      expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, tx)
      expect(prisma.recipe.findMany).not.toHaveBeenCalled()
    })

    it('finds none of no recipes without asking', async () => {
      await expect(libraryRecipeIds(YOU, [])).resolves.toEqual(new Set())
      expect(findMembership).not.toHaveBeenCalled()
      expect(prisma.recipe.findMany).not.toHaveBeenCalled()
    })
  })

  describe('seenBy', () => {
    it('finds the public recipes and those anyone in the household made or saved', async () => {
      inHousehold({ userId: SAM, name: 'Sam' }, { userId: YOU, name: 'Alex' })

      await expect(seenBy(YOU)).resolves.toEqual({
        OR: [
          { public: true },
          { authorId: { in: [SAM, YOU] } },
          { savedBy: { some: { id: { in: [SAM, YOU] } } } },
        ],
      })
    })
  })

  describe('whoseRecipe', () => {
    const people = [
      { userId: SAM, firstName: 'Sam' },
      { userId: YOU, firstName: 'Alex' },
      { userId: JO, firstName: 'Jo' },
    ]
    const STRANGER = 99

    it('is the person’s own when they made it', () => {
      expect(whoseRecipe(YOU, people, YOU, [YOU])).toBe('')
    })

    it('is the person’s own when they saved it, whoever made it', () => {
      expect(whoseRecipe(YOU, people, SAM, [SAM, YOU])).toBe('')
      expect(whoseRecipe(YOU, people, STRANGER, [YOU])).toBe('')
    })

    it('is the member’s who made it', () => {
      expect(whoseRecipe(YOU, people, JO, [SAM, JO])).toBe('Jo')
    })

    it('is the first member’s to save it when its maker isn’t one', () => {
      expect(whoseRecipe(YOU, people, STRANGER, [JO, SAM])).toBe('Sam')
    })

    it('is nobody’s in the household when none of them has it', () => {
      expect(whoseRecipe(YOU, people, STRANGER, [])).toBeUndefined()
      expect(whoseRecipe(YOU, people, STRANGER, [100])).toBeUndefined()
    })
  })

  describe('editingAs', () => {
    const people = [
      { userId: SAM, firstName: 'Sam' },
      { userId: YOU, firstName: 'Alex' },
    ]

    it.each([
      ['its maker, who made it', YOU, 'maker'],
      ['a member, when someone in the household made it', SAM, 'member'],
      ['nobody, when its maker is outside the household', JO, undefined],
    ])('lets the person change a recipe as %s', (_, authorId, expected) => {
      expect(editingAs(YOU, people, authorId)).toBe(expected)
    })
  })

  describe('asEditor', () => {
    // The transaction a change to the household's recipes runs in, in turn
    const TX = { transaction: 'household' } as never
    const change = jest.fn(async () => 'changed')

    beforeEach(() => {
      change.mockClear()
      jest
        .mocked(readHousehold)
        .mockImplementation((_householdId, read) => read(TX))
      prisma.$transaction.mockImplementation((async (
        run: (tx: unknown) => unknown,
      ) => run(TX)) as never)
    })

    it('runs its maker’s change in a transaction of its own', async () => {
      await expect(asEditor(YOU, YOU, change)).resolves.toBe('changed')

      expect(change).toHaveBeenCalledWith(TX)
      expect(findMembership).not.toHaveBeenCalled()
      expect(readHousehold).not.toHaveBeenCalled()
    })

    it('runs a member’s change in turn with changes to the household, once both are still in it', async () => {
      inHousehold({ userId: SAM, name: 'Sam' }, { userId: YOU, name: 'Alex' })

      await expect(asEditor(YOU, SAM, change)).resolves.toBe('changed')

      expect(readHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      // Read again in the household's turn
      expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
      expect(change).toHaveBeenCalledWith(TX)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it.each([
      ['they left', [{ userId: SAM, name: 'Sam' }]],
      ['its maker left', [{ userId: YOU, name: 'Alex' }]],
    ])(
      'changes nothing when %s the household while the change waited its turn',
      async (_, stayed) => {
        jest
          .mocked(findMembership)
          .mockResolvedValue({ householdId: HOUSEHOLD })
        jest.mocked(findMembers).mockResolvedValue({
          name: '',
          members: stayed.map(({ userId, name }) => ({
            userId,
            user: { name, email: '' },
          })),
        })

        await expect(asEditor(YOU, SAM, change)).resolves.toBeUndefined()
        expect(change).not.toHaveBeenCalled()
      },
    )

    it('changes nothing for someone in no household', async () => {
      await expect(asEditor(YOU, SAM, change)).resolves.toBeUndefined()

      expect(readHousehold).not.toHaveBeenCalled()
      expect(change).not.toHaveBeenCalled()
    })
  })

  describe('asHouseholdEditor', () => {
    const TX = { transaction: 'household' } as never
    const change = jest.fn(async () => 'changed')

    beforeEach(() => {
      change.mockClear()
      jest
        .mocked(readHousehold)
        .mockImplementation((_householdId, read) => read(TX))
      prisma.$transaction.mockImplementation((async (
        run: (tx: unknown) => unknown,
      ) => run(TX)) as never)
    })

    it('changes just the person’s own in a transaction when they’re in no household', async () => {
      await expect(asHouseholdEditor(YOU, change)).resolves.toBe('changed')

      expect(change).toHaveBeenCalledWith(TX, [YOU])
      expect(readHousehold).not.toHaveBeenCalled()
    })

    it('changes every member’s in turn with changes to the household, read in that turn', async () => {
      inHousehold({ userId: SAM, name: 'Sam' }, { userId: YOU, name: 'Alex' })

      await expect(asHouseholdEditor(YOU, change)).resolves.toBe('changed')

      expect(readHousehold).toHaveBeenCalledWith(
        HOUSEHOLD,
        expect.any(Function),
      )
      expect(findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
      expect(change).toHaveBeenCalledWith(TX, [SAM, YOU])
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('changes just the person’s own when they left the household while it waited its turn', async () => {
      inHousehold({ userId: SAM, name: 'Sam' })

      await asHouseholdEditor(YOU, change)

      expect(change).toHaveBeenCalledWith(TX, [YOU])
    })
  })
})

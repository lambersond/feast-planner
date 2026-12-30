/** @jest-environment node */
import { mockDeep, mockReset } from 'jest-mock-extended'
import { findRecipesToMatch } from './pantry-repository'
import {
  addItems,
  getPantry,
  getRecipeNeeds,
  removeItem,
  setAlways,
  setDates,
  stillHave,
} from './pantry-service'
import { PANTRY_LIMITS as LIMITS } from '@/constants'
import prismaClient from '@/lib/prisma'
import type { PlanScope } from '../household/types'
import type { PrismaClient } from '@prisma/client'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: mockDeep<PrismaClient>(),
}))
// The library's two bounded reads, and where they stop, are tested with
// the repository
jest.mock('./pantry-repository', () => ({
  ...jest.requireActual('./pantry-repository'),
  findRecipesToMatch: jest.fn(),
}))

const prisma = prismaClient as unknown as ReturnType<
  typeof mockDeep<PrismaClient>
>

const USER = 7
const HOUSEHOLD = 40
// The person's own pantry, and their household's
const ME: PlanScope = { name: 'me', userId: USER }
const HOME: PlanScope = {
  name: 'household',
  userId: USER,
  householdId: HOUSEHOLD,
}
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)
// The browser's day
const TODAY = '2026-12-26'

type Row = {
  id: number
  name: string
  seenOn: Date
  always: boolean
  storedOn: Date
  expiresOn?: Date
}

// The pantry as stored, which adding and taking out change
let rows: Row[]

// The last id given to something stored, and to a meal planned
let lastId: number
let lastMealId: number

// Stored on the day it was seen, and expiring on `expiresOn` when given
const stored = (
  name: string,
  seenOn = '2026-12-01',
  always = false,
  expiresOn?: string,
): Row => {
  lastId += 1
  return {
    id: lastId,
    name,
    seenOn: day(seenOn),
    always,
    storedOn: day(seenOn),
    ...(expiresOn && { expiresOn: day(expiresOn) }),
  }
}

// So many things, each its own
const lots = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Spice ${index + 1}`,
    seenOn: day('2026-12-01'),
    always: false,
    storedOn: day('2026-12-01'),
  }))

// The lock a change took: its kind, and whose pantry
const lockTaken = () => {
  const [, lock, id] = prisma.$executeRaw.mock.calls[0] as unknown[]
  return [lock, id]
}

// What a query of the pantry's rows was limited to
const whereOf = (call: unknown[] | undefined) =>
  (call?.[0] as { where: Record<string, unknown> }).where

// A meal on the plan as it's stored, planned for `date`, and cooked on
// `cookedOn` once it was marked cooked, with what its recipe needs
const planned = (
  title: string,
  ingredients: string[],
  date: string,
  cookedOn?: string,
) => {
  lastMealId += 1
  return {
    id: lastMealId,
    date: day(date),
    ...(cookedOn && { cookedOn: day(cookedOn) }),
    recipe: {
      title,
      ingredients: ingredients.map(name => ({ quantity: '1', name })),
    },
  }
}

// The plan's meals the pantry reads, as stored
const mealsHad = (...meals: ReturnType<typeof planned>[]) =>
  prisma.plannedMeal.findMany.mockResolvedValue(meals as never)

// Saves the days a Still have gives, as the database would: only to the
// things named, and only later than the day each was seen
const saveSeenOn = () =>
  prisma.pantryItem.updateMany.mockImplementation((async ({
    where,
    data,
  }: {
    where: { id: { in: number[] }; seenOn: { lt: Date } }
    data: { seenOn: Date }
  }) => {
    const moved = rows.filter(
      row =>
        where.id.in.includes(row.id) &&
        row.seenOn.getTime() < where.seenOn.lt.getTime(),
    )
    for (const row of moved) row.seenOn = data.seenOn
    return { count: moved.length }
  }) as never)

// Lets the server's clock be somewhere else in the world than the browser
const clockAt = (now: string) =>
  jest.useFakeTimers({
    now: new Date(now),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  })

afterEach(() => {
  jest.useRealTimers()
})

beforeEach(() => {
  mockReset(prisma)
  rows = []
  lastId = 0
  lastMealId = 0
  prisma.$transaction.mockImplementation((async (
    change: (tx: typeof prisma) => unknown,
  ) => change(prisma)) as never)
  prisma.pantryItem.findMany.mockImplementation((async () =>
    rows.map(row => ({ ...row }))) as never)
  prisma.pantryItem.createMany.mockImplementation((async ({
    data,
  }: {
    data: Omit<Row, 'id'>[]
  }) => {
    for (const row of data) {
      lastId += 1
      rows.push({ id: lastId, ...row })
    }
    return { count: data.length }
  }) as never)
  prisma.pantryItem.updateMany.mockResolvedValue({ count: 1 })
  prisma.plannedMeal.findMany.mockResolvedValue([])
})

// A recipe's line, as the database gives it
const line = (recipeId: number, quantity: string, name: string) => ({
  recipeId,
  quantity,
  name,
})

describe('server/pantry/pantry-service', () => {
  describe('getPantry', () => {
    it('gives the pantry from A to Z, each thing with its key, match and days, and an expiry date only when it has one', async () => {
      rows = [
        {
          id: 1,
          name: 'rice',
          seenOn: day('2026-12-20'),
          always: false,
          storedOn: day('2026-12-18'),
        },
        {
          id: 2,
          name: 'Extra virgin olive oil',
          seenOn: day('2026-12-24'),
          always: true,
          storedOn: day('2026-12-24'),
          expiresOn: day('2027-06-01'),
        },
        {
          id: 3,
          name: 'Cumin',
          seenOn: day('2026-12-01'),
          always: false,
          storedOn: day('2026-12-01'),
        },
        // The pantry's own key, and the match beside it
        {
          id: 4,
          name: 'Kosher salt',
          seenOn: day('2026-12-01'),
          always: true,
          storedOn: day('2026-12-01'),
        },
        {
          id: 5,
          name: 'Pepper',
          seenOn: day('2026-12-01'),
          always: true,
          storedOn: day('2026-12-01'),
        },
      ]

      await expect(getPantry(HOME, TODAY)).resolves.toEqual({
        items: [
          {
            id: 3,
            name: 'Cumin',
            key: 'cumin',
            match: 'cumin',
            seenOn: '2026-12-01',
            always: false,
            storedOn: '2026-12-01',
          },
          {
            id: 2,
            name: 'Extra virgin olive oil',
            key: 'olive oil',
            match: 'olive oil',
            seenOn: '2026-12-24',
            always: true,
            storedOn: '2026-12-24',
            expiresOn: '2027-06-01',
          },
          {
            id: 4,
            name: 'Kosher salt',
            key: 'kosher salt',
            match: 'salt',
            seenOn: '2026-12-01',
            always: true,
            storedOn: '2026-12-01',
          },
          {
            id: 5,
            name: 'Pepper',
            key: 'black pepper',
            match: 'black pepper',
            seenOn: '2026-12-01',
            always: true,
            storedOn: '2026-12-01',
          },
          {
            id: 1,
            name: 'rice',
            key: 'rice',
            match: 'rice',
            seenOn: '2026-12-20',
            always: false,
            storedOn: '2026-12-18',
          },
        ],
        scope: 'household',
      })
    })

    it('reads the household’s pantry, or the person’s own out of one', async () => {
      await getPantry(HOME, TODAY)
      await getPantry(ME, TODAY)

      const [home, mine] = prisma.pantryItem.findMany.mock.calls
      expect(whereOf(home)).toEqual({ householdId: HOUSEHOLD })
      expect(whereOf(mine)).toMatchObject({ userId: USER })
      expect(whereOf(mine).householdId).toBeNull()
    })
  })

  describe('getPantry, after meals', () => {
    it('reads the meals of the two weeks up to the browser’s today', async () => {
      rows = [stored('Eggs')]

      await getPantry(HOME, TODAY)

      const [{ where }] = prisma.plannedMeal.findMany.mock.calls[0] as [
        { where: { AND: { OR: unknown[] }[] } },
      ]
      expect(where.AND[1].OR[0]).toEqual({
        cookedOn: { gte: day('2026-12-12'), lte: day(TODAY) },
      })
    })

    // As every list loads the pantry, and most pantries are empty
    it.each([
      ['an empty pantry', []],
      [
        'one where everything is always here',
        [stored('Salt', '2026-12-01', true)],
      ],
    ])('reads no meals for %s, as nothing can be flagged', async (_, kept) => {
      rows = kept

      await getPantry(HOME, TODAY)

      expect(prisma.plannedMeal.findMany).not.toHaveBeenCalled()
    })
  })

  describe('addItems', () => {
    it('takes the household pantry’s lock before reading it, and adds to it, stored that day with no expiry date', async () => {
      await addItems(HOME, ['Rice'], '2026-12-26')

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.pantryItem.findMany.mock.invocationCallOrder[0],
      )
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toEqual({
        householdId: HOUSEHOLD,
      })
      expect(prisma.pantryItem.createMany).toHaveBeenCalledWith({
        data: [
          {
            householdId: HOUSEHOLD,
            name: 'Rice',
            seenOn: day('2026-12-26'),
            storedOn: day('2026-12-26'),
            always: false,
          },
        ],
      })
    })

    it('takes the person’s own lock for their own pantry, and adds to it', async () => {
      await addItems(ME, ['Rice'], '2026-12-26')

      expect(lockTaken()).toEqual([7_520_661, USER])
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toMatchObject({
        userId: USER,
      })
      expect(prisma.pantryItem.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: USER,
            name: 'Rice',
            seenOn: day('2026-12-26'),
            storedOn: day('2026-12-26'),
            always: false,
          },
        ],
      })
    })

    it('says what it added and what was there already, with the pantry as it’s left', async () => {
      rows = [stored('Olive oil')]

      const result = await addItems(
        HOME,
        ['rice', 'cumin', 'Extra virgin olive oil'],
        '2026-12-26',
      )

      expect(result).toEqual({
        items: [
          expect.objectContaining({ name: 'Cumin', seenOn: '2026-12-26' }),
          expect.objectContaining({ name: 'Olive oil' }),
          expect.objectContaining({ name: 'Rice', key: 'rice' }),
        ],
        added: ['Rice', 'Cumin'],
        already: ['Olive oil'],
        scope: 'household',
      })
    })

    it('marks what was there already as seen that day, unless it was seen later', async () => {
      rows = [stored('Milk'), stored('Rice')]

      await addItems(HOME, ['Whole milk'], '2026-12-26')

      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: {
          householdId: HOUSEHOLD,
          id: { in: [1] },
          seenOn: { lt: day('2026-12-26') },
        },
        data: { seenOn: day('2026-12-26') },
      })
      expect(prisma.pantryItem.createMany).not.toHaveBeenCalled()
    })

    it('starts again what was there already, in turn with other changes, if it expired before that day', async () => {
      rows = [stored('Milk', '2026-12-01', false, '2026-12-25')]

      await addItems(HOME, ['Milk'], TODAY)

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledTimes(2)
      const [{ where, data }] = prisma.pantryItem.updateMany.mock.calls[1] as [
        { where: unknown; data: { storedOn: Date; expiresOn: unknown } },
      ]
      // Only one with an expiry date before that day
      expect(where).toEqual({
        householdId: HOUSEHOLD,
        id: { in: [1] },
        expiresOn: { lt: day(TODAY) },
      })
      expect(data.storedOn).toEqual(day(TODAY))
      expect(data.expiresOn).toBeNull()
    })

    it('starts nothing again on Undo, which puts back', async () => {
      rows = [stored('Milk', '2026-12-01', false, '2026-12-25')]

      await addItems(HOME, ['Milk'], '2026-12-01', { storedOn: '2026-12-01' })

      // Only marked seen
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledTimes(1)
      expect(
        whereOf(prisma.pantryItem.updateMany.mock.calls[0]),
      ).toHaveProperty('seenOn')
    })

    // An add pairs as At home does, so Kosher salt is the salt the pantry
    // has. Undo pairs by the list's key, as adds did before matches came,
    // so it puts back the very thing it took out.
    it.each([
      ['an add of', 'Kosher salt', 'Salt', {}, [], ['Salt']],
      [
        'Undo of',
        'Kosher salt',
        'Salt',
        { storedOn: '2026-12-01' },
        ['Kosher salt'],
        [],
      ],
      [
        'Undo of',
        'Pepper',
        'Black pepper',
        { storedOn: '2026-12-01' },
        ['Pepper'],
        [],
      ],
    ])(
      'pairs %s %s with %s in the pantry',
      async (_, named, had, putBack, added, already) => {
        rows = [stored(had)]

        await expect(
          addItems(HOME, [named], '2026-12-01', putBack),
        ).resolves.toMatchObject({ added, already })
      },
    )

    it('adds nothing when the new things would pass the limit, and says how many more fit', async () => {
      rows = lots(LIMITS.kept - 10)
      const names = Array.from({ length: 14 }, (_, index) => `Herb ${index}`)

      await expect(
        addItems(HOME, ['Spice 1', ...names], '2026-12-26'),
      ).resolves.toEqual({
        error: 'PANTRY_FULL',
        message:
          'Your pantry has room for 10 more. Add fewer, or take some out.',
        room: 10,
      })
      expect(prisma.pantryItem.createMany).not.toHaveBeenCalled()
      expect(prisma.pantryItem.updateMany).not.toHaveBeenCalled()
    })

    it('puts back something as it was, always here and with its dates, as Undo does', async () => {
      await addItems(HOME, ['Salt'], '2026-12-01', {
        always: true,
        storedOn: '2026-11-20',
        expiresOn: '2027-06-01',
      })

      expect(prisma.pantryItem.createMany).toHaveBeenCalledWith({
        data: [
          {
            householdId: HOUSEHOLD,
            name: 'Salt',
            seenOn: day('2026-12-01'),
            storedOn: day('2026-11-20'),
            expiresOn: day('2027-06-01'),
            always: true,
          },
        ],
      })
    })

    it('says when the pantry is full', async () => {
      rows = lots(LIMITS.kept)

      await expect(addItems(HOME, ['Rice'], '2026-12-26')).resolves.toEqual({
        error: 'PANTRY_FULL',
        message: 'Your pantry is full (300 things). Take some out to add more.',
        room: 0,
      })
    })

    it('still marks what a full pantry has as seen', async () => {
      rows = lots(LIMITS.kept)

      await expect(
        addItems(HOME, ['Spice 1'], '2026-12-26'),
      ).resolves.toMatchObject({ added: [], already: ['Spice 1'] })
      expect(prisma.pantryItem.updateMany).toHaveBeenCalled()
    })
  })

  describe('removeItem', () => {
    it('takes something out of the pantry, in turn with adding', async () => {
      prisma.pantryItem.deleteMany.mockResolvedValue({ count: 1 })

      await expect(removeItem(HOME, 3)).resolves.toBe(true)

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(prisma.pantryItem.deleteMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, id: 3 },
      })
    })

    it('says when it isn’t in that pantry, as with another kitchen’s', async () => {
      prisma.pantryItem.deleteMany.mockResolvedValue({ count: 0 })

      await expect(removeItem(ME, 3)).resolves.toBe(false)

      expect(lockTaken()).toEqual([7_520_661, USER])
      expect(whereOf(prisma.pantryItem.deleteMany.mock.calls[0])).toMatchObject(
        {
          userId: USER,
          id: 3,
        },
      )
    })
  })

  describe('stillHave', () => {
    it('keeps what a meal cooked today used seen from tomorrow, and the rest today, in turn with other changes, saying how many', async () => {
      rows = [stored('Eggs'), stored('Rice')]
      mealsHad(planned('Shakshuka', ['eggs'], TODAY, TODAY))

      await expect(stillHave(HOME, [1, 2], TODAY)).resolves.toBe(2)

      expect(lockTaken()).toEqual([7_520_662, HOUSEHOLD])
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toEqual({
        householdId: HOUSEHOLD,
        id: { in: [1, 2] },
      })
      // Only the meals cooked today
      const [{ where }] = prisma.plannedMeal.findMany.mock.calls[0] as [
        { where: { AND: { OR: unknown[] }[] } },
      ]
      expect(where.AND[1].OR[0]).toEqual({
        cookedOn: { gte: day(TODAY), lte: day(TODAY) },
      })
      // Each only ever moved to a later day
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledTimes(2)
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: {
          householdId: HOUSEHOLD,
          id: { in: [1] },
          seenOn: { lt: day('2026-12-27') },
        },
        data: { seenOn: day('2026-12-27') },
      })
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: {
          householdId: HOUSEHOLD,
          id: { in: [2] },
          seenOn: { lt: day(TODAY) },
        },
        data: { seenOn: day(TODAY) },
      })
    })

    it('stops a meal cooked the same day flagging it, that day and after, as when someone checks after dinner', async () => {
      rows = [stored('Eggs', '2026-12-20')]
      saveSeenOn()
      mealsHad(planned('Shakshuka', ['eggs'], TODAY, TODAY))
      const before = await getPantry(HOME, TODAY)

      await stillHave(HOME, [1], TODAY)
      const after = await getPantry(HOME, TODAY)
      const nextDay = await getPantry(HOME, '2026-12-27')

      expect(before.items[0].usedIn).toEqual([
        { title: 'Shakshuka', day: TODAY },
      ])
      expect(after.items[0]).not.toHaveProperty('usedIn')
      expect(nextDay.items[0]).not.toHaveProperty('usedIn')
    })

    it('still lets that evening’s meal, planned and never marked cooked, flag it the next day after a Still have in the morning', async () => {
      rows = [stored('Eggs', '2026-12-20')]
      saveSeenOn()
      mealsHad(
        planned('Omelette', ['eggs'], '2026-12-24'),
        planned('Shakshuka', ['eggs'], TODAY),
      )

      await stillHave(HOME, [1], TODAY)
      const after = await getPantry(HOME, TODAY)
      const nextDay = await getPantry(HOME, '2026-12-27')

      expect(after.items[0]).not.toHaveProperty('usedIn')
      expect(nextDay.items[0].usedIn).toEqual([
        { title: 'Shakshuka', day: TODAY },
      ])
    })

    it('keeps a later day, as when a page left open since yesterday says it again, and still finds it', async () => {
      rows = [stored('Eggs', '2026-12-27')]
      saveSeenOn()

      await expect(stillHave(HOME, [1], '2026-12-25')).resolves.toBe(1)

      expect(rows[0].seenOn).toEqual(day('2026-12-27'))
    })

    it('finds none of another kitchen’s', async () => {
      await expect(stillHave(ME, [1], TODAY)).resolves.toBe(0)

      expect(lockTaken()).toEqual([7_520_661, USER])
      expect(whereOf(prisma.pantryItem.findMany.mock.calls[0])).toMatchObject({
        userId: USER,
        id: { in: [1] },
      })
      expect(prisma.plannedMeal.findMany).not.toHaveBeenCalled()
      expect(prisma.pantryItem.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('setAlways', () => {
    // One write, which no other change reads to write, so it takes no lock
    it('marks something in the pantry always here, without waiting for other changes', async () => {
      await expect(setAlways(HOME, 3, true)).resolves.toBe(true)

      expect(prisma.$executeRaw).not.toHaveBeenCalled()
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, id: 3 },
        data: { always: true },
      })
    })

    it('says when it isn’t in that pantry, as with another kitchen’s', async () => {
      prisma.pantryItem.updateMany.mockResolvedValue({ count: 0 })

      await expect(setAlways(ME, 3, false)).resolves.toBe(false)

      expect(whereOf(prisma.pantryItem.updateMany.mock.calls[0])).toMatchObject(
        { userId: USER, id: 3 },
      )
    })
  })

  describe('setDates', () => {
    // One write, and an add that starts it again is one write too
    it('sets the days something was stored and expires on, without waiting for other changes', async () => {
      await expect(
        setDates(HOME, 3, { storedOn: '2026-12-20', expiresOn: '2027-01-03' }),
      ).resolves.toBe(true)

      expect(prisma.$executeRaw).not.toHaveBeenCalled()
      expect(prisma.pantryItem.updateMany).toHaveBeenCalledWith({
        where: { householdId: HOUSEHOLD, id: 3 },
        data: { storedOn: day('2026-12-20'), expiresOn: day('2027-01-03') },
      })
    })

    it('clears the expiry date when there’s none', async () => {
      await setDates(HOME, 3, { storedOn: '2026-12-20' })

      const [{ data }] = prisma.pantryItem.updateMany.mock.calls[0] as [
        { data: { storedOn: Date; expiresOn: unknown } },
      ]
      expect(data.storedOn).toEqual(day('2026-12-20'))
      expect(data.expiresOn).toBeNull()
    })

    it('says when it isn’t in that pantry, as with another kitchen’s', async () => {
      prisma.pantryItem.updateMany.mockResolvedValue({ count: 0 })

      await expect(setDates(ME, 3, { storedOn: TODAY })).resolves.toBe(false)

      expect(whereOf(prisma.pantryItem.updateMany.mock.calls[0])).toMatchObject(
        { userId: USER, id: 3 },
      )
    })
  })

  // Only the browser knows the person's day, so the server's clock, in UTC,
  // never decides what's flagged
  describe('the day, either side of UTC', () => {
    it('in Sydney in the morning, keeps a Still have, so a meal cooked the day before isn’t flagged', async () => {
      clockAt('2026-12-10T23:30:00Z')
      rows = [stored('Eggs', '2026-12-05')]
      saveSeenOn()
      mealsHad(planned('Shakshuka', ['eggs'], '2026-12-10', '2026-12-10'))

      await stillHave(HOME, [1], '2026-12-11')
      const { items } = await getPantry(HOME, '2026-12-11')

      // The browser's day, not the server's, as no meal had then used it
      expect(rows[0].seenOn).toEqual(day('2026-12-11'))
      expect(items[0]).not.toHaveProperty('usedIn')
    })

    it('in California in the evening, flags what was put away by a meal cooked after, the same day', async () => {
      clockAt('2026-12-11T02:00:00Z')
      mealsHad(
        planned('Shakshuka', ['eggs'], '2026-12-10', '2026-12-10'),
        // Still to come there, though it's the next day in UTC
        planned('Rice bowl', ['rice'], '2026-12-10'),
      )

      await addItems(HOME, ['Eggs', 'Rice'], '2026-12-10')
      const { items } = await getPantry(HOME, '2026-12-10')

      expect(items).toEqual([
        expect.objectContaining({
          name: 'Eggs',
          seenOn: '2026-12-10',
          usedIn: [{ title: 'Shakshuka', day: '2026-12-10' }],
        }),
        expect.not.objectContaining({ usedIn: expect.anything() }),
      ])
    })
  })

  describe('getRecipeNeeds', () => {
    const recipesRead = jest.mocked(findRecipesToMatch)

    beforeEach(() => {
      recipesRead.mockResolvedValue({ ids: [], lines: [], partial: false })
      prisma.personalSwap.findMany.mockResolvedValue([])
    })

    it.each([
      ['every member of their household', { householdId: HOUSEHOLD }, [7, 8]],
      // Prisma finds no membership for someone in no household
      ['theirs alone, in no household', undefined, [USER]],
    ])('reads the recipes %s saved', async (_case, membership, userIds) => {
      prisma.householdMember.findUnique.mockResolvedValue(membership as never)
      prisma.household.findUnique.mockResolvedValue({
        name: 'Home',
        members: [
          { userId: USER, user: { name: 'Sam Rivera', email: '' } },
          { userId: 8, user: { name: 'Jo Rivera', email: '' } },
        ],
      } as never)

      await getRecipeNeeds(USER)

      expect(recipesRead).toHaveBeenCalledWith(userIds)
    })

    it('gives each recipe, newest first, with whether it lists ingredients and what it needs', async () => {
      recipesRead.mockResolvedValue({
        ids: [3, 2, 1],
        lines: [
          line(3, '2 cups', 'basmati rice'),
          line(3, '3 cups', 'water'),
          line(2, '1 cup', 'water'),
        ],
        partial: true,
      })

      await expect(getRecipeNeeds(USER)).resolves.toEqual({
        recipes: [
          {
            recipeId: 3,
            listed: true,
            needs: [
              { match: 'basmati rice', name: 'Basmati rice', canAdd: true },
            ],
          },
          // Only water, which is never bought, so nothing's counted
          { recipeId: 2, listed: true, needs: [] },
          { recipeId: 1, listed: false, needs: [] },
        ],
        partial: true,
      })
    })

    it('reads the kitchen’s swaps once for every recipe, and gives each recipe its own', async () => {
      prisma.householdMember.findUnique.mockResolvedValue({
        householdId: HOUSEHOLD,
      } as never)
      prisma.household.findUnique.mockResolvedValue({
        name: 'Home',
        members: [{ userId: USER, user: { name: 'Sam Rivera', email: '' } }],
      } as never)
      recipesRead.mockResolvedValue({
        ids: [3, 2],
        lines: [line(3, '1 lb', 'ground beef'), line(2, '1 lb', 'ground beef')],
        partial: false,
      })
      prisma.personalSwap.findMany.mockResolvedValue([
        {
          recipeId: 2,
          insteadOf: 'ground beef',
          name: 'Ground beef',
          use: 'Ground turkey',
        },
      ] as never)

      const { recipes } = await getRecipeNeeds(USER)

      // The household's, as its pantry is the one counted
      expect(prisma.personalSwap.findMany).toHaveBeenCalledTimes(1)
      expect(prisma.personalSwap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { householdId: HOUSEHOLD } }),
      )
      expect(recipes.map(({ needs }) => needs[0].swaps)).toEqual([
        undefined,
        ['ground turkey'],
      ])
    })
  })
})

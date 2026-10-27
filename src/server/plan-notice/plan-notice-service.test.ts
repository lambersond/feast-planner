/** @jest-environment node */
import { Prisma } from '@prisma/client'
import {
  changeHousehold,
  findMembership,
  readHousehold,
} from '../household/household-repository'
import * as repository from './plan-notice-repository'
import {
  markSeen,
  noticesFor,
  setPlanNotices,
  tellHousehold,
} from './plan-notice-service'
import { PLAN_NOTICE_LIMITS as LIMITS } from '@/constants'
import { pushService } from '@/server/push'
import type { PlanNoticeMeal, PushMessage } from '@/schemas/household-schema'
import type { PlannedMeal } from '@/schemas/meal-plan-schema'

jest.mock('server-only', () => ({}))
jest.mock('@/server/push', () => ({
  pushService: { notify: jest.fn(), pushConfigured: jest.fn() },
}))
jest.mock('../household/household-repository', () => ({
  changeHousehold: jest.fn(),
  findMembership: jest.fn(),
  readHousehold: jest.fn(),
}))
jest.mock('./plan-notice-repository', () => ({
  readClock: jest.fn(),
  findMembers: jest.fn(),
  findRecipeTitles: jest.fn(),
  findLatestFrom: jest.fn(),
  createNotice: jest.fn(),
  updateUnseenMeals: jest.fn(),
  deleteOldNotices: jest.fn(),
  findNotices: jest.fn(),
  markSeen: jest.fn(),
  deleteNoticesOf: jest.fn(),
  findPlanNotices: jest.fn(),
  setPlanNotices: jest.fn(),
}))

const repo = jest.mocked(repository)
const push = jest.mocked(pushService)
const inTurn = jest.mocked(changeHousehold)
const readInTurn = jest.mocked(readHousehold)
const membershipOf = jest.mocked(findMembership)

// The transaction changes to the household are made in, one at a time
const TX = { transaction: 'household' } as never
// The transaction a bell reads it in, between changes
const READ_TX = { transaction: 'household, read' } as never
const HOUSEHOLD = 40
// Monday, October 26, 2026
const NOW = new Date('2026-10-26T12:00:00.000Z')
const MINUTE_MS = 60_000
const DAY_MS = 86_400_000
const later = (minutes: number) => new Date(NOW.getTime() + minutes * MINUTE_MS)

type Person = { id: number; name: string | null; planNotices?: boolean }

const ALEX: Person = { id: 1, name: 'Alex Smith' }
const SAM: Person = { id: 2, name: 'Sam  Jones' }
const JO: Person = { id: 3, name: 'Jo' }
// Turned notices about plans off
const KIM: Person = { id: 4, name: 'Kim Lee', planNotices: false }

// The household's plan, as each of them plans on it
const planOf = (person: Person) =>
  ({ name: 'household', userId: person.id, householdId: HOUSEHOLD }) as const

const TITLES: Record<number, string> = {
  10: 'Chicken Tacos',
  11: 'Rice',
  12: 'Salad',
  13: 'Pancakes',
  // Another recipe of the same name as one above
  14: 'Rice',
}
// Recipes deleted since they were planned
const DELETED = new Set([99])
const titleOf = (recipeId: number) => TITLES[recipeId] ?? `Dish ${recipeId}`

let nextMealId = 1
const planned = (
  recipeId: number,
  date = '2026-10-26',
  slot: PlannedMeal['slot'] = 'dinner',
): PlannedMeal => ({ id: nextMealId++, recipeId, date, slot })

// Dinners of recipes `from` on, each a dish of its own
const many = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) => planned(from + index))

const dish = (
  recipeId: number,
  date = '2026-10-26',
  slot: PlanNoticeMeal['slot'] = 'dinner',
): PlanNoticeMeal => ({ date, slot, title: titleOf(recipeId) })

// The notices as the database keeps them, and who's in the household
type Stored = {
  id: number
  userId: number
  householdId: number
  actorId: number | null
  actorName: string
  meals: unknown
  seenAt: Date | null
  updatedAt: Date
}
let stored: Stored[]
let members: Person[]

const newestFirst = (notices: Stored[]) =>
  notices.toSorted(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || b.id - a.id,
  )

const noticesOf = (person: Person) =>
  newestFirst(stored.filter(notice => notice.userId === person.id))

const keep = (notice: Omit<Stored, 'id'>) => {
  const kept = { id: stored.length + 1, ...notice }
  stored.push(kept)
  return kept
}

// The household's lock, as the database keeps it: each change to the
// household, and each read of it, waits for those that asked before it
let lockedUntil: Promise<unknown>
function inLockOrder<T>(run: () => Promise<T>) {
  const ran = lockedUntil.then(run)
  lockedUntil = ran.catch(() => {})
  return ran
}

// Holds the household's lock, as another change to it would, until let go
async function holdLock() {
  let holding!: VoidFunction
  let letGo!: VoidFunction
  const held = new Promise<void>(resolve => (holding = resolve))
  const done = inLockOrder(() => {
    holding()
    return new Promise<void>(resolve => (letGo = resolve))
  })
  await held
  return { done, letGo }
}

// Lets what's been started run until it waits for the lock
const untilWaiting = () => new Promise(resolve => setImmediate(resolve))

// The database's clock
let clock: Date

// The repository as the database would answer, so what's written once is
// what's read next
beforeEach(() => {
  stored = []
  members = [ALEX, SAM, JO, KIM]
  lockedUntil = Promise.resolve()
  clock = NOW
  // A millisecond passes between one look at the clock and the next
  repo.readClock.mockImplementation(async () => {
    const now = clock
    clock = new Date(clock.getTime() + 1)
    return now
  })
  inTurn.mockImplementation((_id, change) => inLockOrder(() => change(TX)))
  readInTurn.mockImplementation((_id, read) => inLockOrder(() => read(READ_TX)))
  membershipOf.mockImplementation(async userId =>
    members.some(member => member.id === userId)
      ? { householdId: HOUSEHOLD }
      : undefined,
  )
  repo.findMembers.mockImplementation((async () =>
    members.map(person => ({
      userId: person.id,
      user: { name: person.name, planNotices: person.planNotices ?? true },
    }))) as never)
  repo.findRecipeTitles.mockImplementation(
    async ids =>
      new Map(ids.filter(id => !DELETED.has(id)).map(id => [id, titleOf(id)])),
  )
  repo.findLatestFrom.mockImplementation(
    async (userId, householdId, actorId) =>
      newestFirst(stored).find(
        notice =>
          notice.userId === userId &&
          notice.householdId === householdId &&
          notice.actorId === actorId,
      ) as never,
  )
  repo.createNotice.mockImplementation(async (notice, now) => {
    // eslint-disable-next-line unicorn/no-null -- an empty column, as Prisma gives it
    keep({ ...notice, seenAt: null, updatedAt: now })
  })
  repo.updateUnseenMeals.mockImplementation(async (id, meals, now) => {
    const notice = stored.find(row => row.id === id && !row.seenAt)
    if (!notice) return false
    notice.meals = meals
    notice.updatedAt = now
    return true
  })
  repo.deleteOldNotices.mockImplementation(async (userId, keptAfter, count) => {
    const theirs = newestFirst(stored.filter(row => row.userId === userId))
    const kept = new Set(
      theirs
        .filter(row => row.updatedAt >= keptAfter)
        .slice(0, count)
        .map(row => row.id),
    )
    stored = stored.filter(row => row.userId !== userId || kept.has(row.id))
  })
  repo.findNotices.mockImplementation((async (
    userId: number,
    householdId: number,
    since: Date,
    take: number,
  ) =>
    newestFirst(
      stored.filter(
        row =>
          row.userId === userId &&
          row.householdId === householdId &&
          row.updatedAt >= since &&
          members.some(member => member.id === userId),
      ),
    ).slice(0, take)) as never)
  repo.markSeen.mockImplementation(async (userId, ids, at, now) => {
    for (const row of stored) {
      const marked =
        row.userId === userId &&
        ids.includes(row.id) &&
        !row.seenAt &&
        row.updatedAt < at
      if (marked) row.seenAt = now
    }
  })
  repo.findPlanNotices.mockImplementation(
    async userId =>
      members.find(member => member.id === userId)?.planNotices ?? true,
  )
  push.pushConfigured.mockReturnValue(true)
  push.notify.mockResolvedValue()
})

// What each person's newest notice says, as the bell has it
async function bellOf(person: Person, now = NOW) {
  const { notices } = await noticesFor(person.id, now)
  return notices
}

// Marks seen those Alex's bell showed new, as it does once it's opened
async function opened(read: Awaited<ReturnType<typeof noticesFor>>) {
  const shownNew = read.notices.filter(notice => !notice.seen)
  await markSeen(
    ALEX.id,
    shownNew.map(notice => notice.id),
    new Date(read.noticesAt),
    later(30),
  )
}

// Whether each of someone's notices has been seen, and its dishes
const seenOf = (person: Person) =>
  noticesOf(person).map(({ meals, seenAt }) => ({
    meals,
    seen: Boolean(seenAt),
  }))

// Who was sent which push notifications, in the order they were sent
const pushes = () =>
  push.notify.mock.calls.map(([userIds, message]) => ({ userIds, message }))

const pushTo = (person: Person, body: string, start = '2026-10-25') => ({
  userIds: [person.id],
  message: {
    title: 'Household meal plan',
    body,
    url: `/week?start=${start}&plan=household`,
  } satisfies PushMessage,
})

describe('server/plan-notice/plan-notice-service', () => {
  describe('tellHousehold', () => {
    it('tells the household’s other members who planned what, in their bells', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      for (const person of [ALEX, JO]) {
        expect(await bellOf(person)).toEqual([
          {
            id: expect.any(Number),
            from: 'Sam',
            meals: [dish(10)],
            url: '/week?start=2026-10-25&plan=household',
            updatedAt: NOW.toISOString(),
            seen: false,
          },
        ])
      }
      expect(repo.createNotice).toHaveBeenCalledWith(
        {
          userId: ALEX.id,
          householdId: HOUSEHOLD,
          actorId: SAM.id,
          actorName: 'Sam',
          meals: [dish(10)],
        },
        NOW,
        TX,
      )
    })

    it('doesn’t tell whoever planned', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(noticesOf(SAM)).toEqual([])
      expect(pushes().map(({ userIds }) => userIds)).toEqual([
        [ALEX.id],
        [JO.id],
      ])
    })

    it('doesn’t tell members who turned it off', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(noticesOf(KIM)).toEqual([])
      expect(push.notify).not.toHaveBeenCalledWith([KIM.id], expect.anything())
    })

    it('tells the members there are as it’s written, in turn with changes to the household', async () => {
      // Jo left after the meals were planned
      members = [ALEX, SAM]

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(inTurn).toHaveBeenCalledWith(HOUSEHOLD, expect.any(Function))
      expect(repo.findMembers).toHaveBeenCalledWith(HOUSEHOLD, TX)
      expect(stored.map(notice => notice.userId)).toEqual([ALEX.id])
    })

    it('writes them as changed when it’s the household’s turn, by the database’s clock', async () => {
      // Another change to the household is under way
      const lock = await holdLock()
      const telling = tellHousehold(planOf(SAM), [planned(10)])
      clock = later(1)
      lock.letGo()
      await Promise.all([lock.done, telling])

      expect(repo.readClock).toHaveBeenCalledWith(TX)
      expect(repo.createNotice).toHaveBeenCalledWith(
        expect.objectContaining({ userId: ALEX.id }),
        later(1),
        TX,
      )
    })

    it('tells nobody once whoever planned has left, taking their recipes', async () => {
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
      members = [ALEX, JO]

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(stored).toEqual([])
      expect(push.notify).not.toHaveBeenCalled()
      expect(logged).not.toHaveBeenCalled()
    })

    it('tells nobody when nothing was added', async () => {
      await tellHousehold(planOf(SAM), [], NOW)

      expect(inTurn).not.toHaveBeenCalled()
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('names each dish by its recipe’s title, earliest first, leaving out recipes deleted since', async () => {
      await tellHousehold(
        planOf(SAM),
        [
          planned(10, '2026-10-27', 'dinner'),
          planned(99, '2026-10-26', 'dinner'),
          planned(12, '2026-10-27', 'lunch'),
          planned(13, '2026-10-26', 'breakfast'),
        ],
        NOW,
      )

      expect(repo.findRecipeTitles).toHaveBeenCalledWith([10, 99, 12, 13], TX)
      const [notice] = await bellOf(ALEX)
      expect(notice.meals).toEqual([
        dish(13, '2026-10-26', 'breakfast'),
        dish(12, '2026-10-27', 'lunch'),
        dish(10, '2026-10-27', 'dinner'),
      ])
    })

    it('tells nobody when every recipe was deleted since', async () => {
      await tellHousehold(planOf(SAM), [planned(99)], NOW)

      expect(stored).toEqual([])
    })

    it('says a dish once at a meal, whichever recipe of that name it was', async () => {
      await tellHousehold(planOf(SAM), [planned(11), planned(14)], NOW)

      const [notice] = await bellOf(ALEX)
      expect(notice.meals).toEqual([dish(11)])
    })
  })

  describe('tellHousehold, one notice per save, merged when soon after another', () => {
    it('adds a side planned soon after to the notice for its main', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      await tellHousehold(planOf(SAM), [planned(11)], later(10))

      expect(await bellOf(ALEX)).toEqual([
        expect.objectContaining({
          from: 'Sam',
          meals: [dish(10), dish(11)],
          updatedAt: later(10).toISOString(),
          seen: false,
        }),
      ])
      expect(repo.updateUnseenMeals).toHaveBeenCalledWith(
        expect.any(Number),
        [dish(10), dish(11)],
        later(10),
        TX,
      )
    })

    it('makes one notice per save otherwise', async () => {
      await tellHousehold(planOf(SAM), [planned(10), planned(11)], NOW)

      expect(noticesOf(ALEX)).toHaveLength(1)
    })

    it('keeps adding while each save comes within 60 minutes of the last change', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      await tellHousehold(planOf(SAM), [planned(11)], later(50))
      await tellHousehold(planOf(SAM), [planned(12)], later(110))

      expect(noticesOf(ALEX)).toEqual([
        expect.objectContaining({ meals: [dish(10), dish(11), dish(12)] }),
      ])
    })

    it('makes a new notice more than 60 minutes after the last change', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      await tellHousehold(planOf(SAM), [planned(11)], later(60))
      await tellHousehold(planOf(SAM), [planned(12)], later(121))

      expect(noticesOf(ALEX).map(notice => notice.meals)).toEqual([
        [dish(12)],
        [dish(10), dish(11)],
      ])
    })

    it('makes a new notice once the member has seen the last one', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      const [seen] = noticesOf(ALEX)
      seen.seenAt = later(5)

      await tellHousehold(planOf(SAM), [planned(11)], later(10))

      expect(noticesOf(ALEX).map(notice => notice.meals)).toEqual([
        [dish(11)],
        [dish(10)],
      ])
      // Jo hadn't seen theirs
      expect(noticesOf(JO).map(notice => notice.meals)).toEqual([
        [dish(10), dish(11)],
      ])
    })

    it('makes a new notice of the dishes when the last one is seen while they’re added', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      push.notify.mockClear()
      const findLatest = repo.findLatestFrom.getMockImplementation()
      repo.findLatestFrom.mockImplementation(async (userId, ...rest) => {
        const latest = await findLatest?.(userId, ...rest)
        const read = latest && { ...latest }
        // Alex's bell marks it seen once it's been read here, as unseen
        if (userId === ALEX.id) noticesOf(ALEX)[0].seenAt = later(9)
        return read
      })

      await tellHousehold(planOf(SAM), [planned(11)], later(10))

      expect(seenOf(ALEX)).toEqual([
        { meals: [dish(11)], seen: false },
        { meals: [dish(10)], seen: true },
      ])
      expect(pushes()[0]).toEqual(
        pushTo(ALEX, 'Sam added Rice to dinner on Mon, Oct 26'),
      )
    })

    it('makes a new notice for another planner', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      await tellHousehold(planOf(ALEX), [planned(11)], later(10))

      expect(
        noticesOf(JO).map(({ actorName, meals }) => ({ actorName, meals })),
      ).toEqual([
        { actorName: 'Alex', meals: [dish(11)] },
        { actorName: 'Sam', meals: [dish(10)] },
      ])
    })

    it('adds no dish twice', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      // Taken off and planned again, with another of a name already there
      await tellHousehold(
        planOf(SAM),
        [planned(10), planned(14), planned(12)],
        later(10),
      )

      // In the order they were added, at the same meal
      const [notice] = await bellOf(ALEX)
      expect(notice.meals).toEqual([dish(10), dish(14), dish(12)])
    })

    it('changes nothing, and sends nothing, when the notice has every dish already', async () => {
      await tellHousehold(planOf(SAM), [planned(11)], NOW)
      push.notify.mockClear()

      await tellHousehold(planOf(SAM), [planned(14)], later(10))

      expect(repo.updateUnseenMeals).not.toHaveBeenCalled()
      expect(noticesOf(ALEX)).toEqual([
        expect.objectContaining({ updatedAt: NOW }),
      ])
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('holds at most 100 dishes, leaving the rest out', async () => {
      await tellHousehold(planOf(SAM), many(100, 98), NOW)

      await tellHousehold(planOf(SAM), many(300, 5), later(10))

      const [notice] = noticesOf(ALEX)
      expect(notice.meals).toHaveLength(LIMITS.dishes)
      expect(notice.meals).toEqual(
        expect.arrayContaining([dish(300), dish(301)]),
      )
      expect(notice.meals).not.toContainEqual(dish(302))
      push.notify.mockClear()

      // A full notice takes no more, and nobody is told again
      await tellHousehold(planOf(SAM), many(400, 1), later(20))
      expect(noticesOf(ALEX)).toEqual([notice])
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('holds at most 100 dishes in a new notice too', async () => {
      await tellHousehold(planOf(SAM), many(100, 101), NOW)

      expect(noticesOf(ALEX)[0].meals).toHaveLength(LIMITS.dishes)
    })
  })

  describe('tellHousehold, keeping', () => {
    it('keeps each person’s 30 newest notices', async () => {
      // Two hours apart, so none is added to another
      for (let save = 0; save < 31; save++) {
        await tellHousehold(planOf(SAM), [planned(10)], later(save * 120))
      }

      const kept = noticesOf(ALEX)
      expect(kept).toHaveLength(LIMITS.kept)
      expect(kept.at(-1)?.updatedAt).toEqual(later(120))
      expect(repo.deleteOldNotices).toHaveBeenCalledWith(
        ALEX.id,
        new Date(later(30 * 120).getTime() - 14 * DAY_MS),
        30,
        TX,
      )
    })

    it('deletes notices more than 14 days old when one is written', async () => {
      const old = (days: number) => ({
        userId: ALEX.id,
        householdId: HOUSEHOLD,
        actorId: JO.id,
        actorName: 'Jo',
        meals: [dish(13)],
        // eslint-disable-next-line unicorn/no-null -- an empty column, as Prisma gives it
        seenAt: null,
        updatedAt: new Date(NOW.getTime() - days * DAY_MS),
      })
      keep(old(15))
      const recent = keep(old(13))

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(noticesOf(ALEX).map(notice => notice.id)).toEqual([
        expect.any(Number),
        recent.id,
      ])
    })
  })

  describe('tellHousehold, push notifications', () => {
    it('sends each member told what their notice says, for the Week page', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(pushes()).toEqual([
        pushTo(ALEX, 'Sam added Chicken Tacos to dinner on Mon, Oct 26'),
        pushTo(JO, 'Sam added Chicken Tacos to dinner on Mon, Oct 26'),
      ])
    })

    it('says the whole of a notice once more was added to it', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      push.notify.mockClear()

      await tellHousehold(planOf(SAM), [planned(11)], later(10))

      expect(pushes()).toEqual([
        pushTo(ALEX, 'Sam planned 2 dishes for dinner on Mon, Oct 26'),
        pushTo(JO, 'Sam planned 2 dishes for dinner on Mon, Oct 26'),
      ])
    })

    it('says what each member’s own notice says', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      noticesOf(ALEX)[0].seenAt = later(5)
      push.notify.mockClear()

      await tellHousehold(planOf(SAM), [planned(11)], later(10))

      expect(pushes()).toEqual([
        pushTo(ALEX, 'Sam added Rice to dinner on Mon, Oct 26'),
        pushTo(JO, 'Sam planned 2 dishes for dinner on Mon, Oct 26'),
      ])
    })

    it('opens the week of the notice’s first day', async () => {
      await tellHousehold(
        planOf(SAM),
        [planned(10, '2026-11-03'), planned(11, '2026-11-02', 'lunch')],
        NOW,
      )

      expect(pushes()[0]).toEqual(
        pushTo(ALEX, 'Sam planned 2 meals for Nov 2 – Nov 3', '2026-11-01'),
      )
    })

    it('sends to one member at a time', async () => {
      let sending = 0
      let most = 0
      push.notify.mockImplementation(async () => {
        sending++
        most = Math.max(most, sending)
        await Promise.resolve()
        sending--
      })

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(push.notify).toHaveBeenCalledTimes(2)
      expect(most).toBe(1)
    })

    it('sends nothing when notifications aren’t set up, but still fills the bell', async () => {
      push.pushConfigured.mockReturnValue(false)

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(push.notify).not.toHaveBeenCalled()
      expect(await bellOf(ALEX)).toHaveLength(1)
    })
  })

  describe('tellHousehold, when it fails', () => {
    it('only logs it, without anyone’s details', async () => {
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
      repo.createNotice.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Foreign key failed on { actorName: "Sam", title: "Chicken Tacos" }',
          { code: 'P2003', clientVersion: '6.19.3' },
        ),
      )

      await expect(
        tellHousehold(planOf(SAM), [planned(10)], NOW),
      ).resolves.toBeUndefined()

      expect(logged).toHaveBeenCalledWith(
        'Telling the household about a plan failed:',
        'P2003',
      )
      expect(push.notify).not.toHaveBeenCalled()
    })

    it('logs only the kind of any other failure', async () => {
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
      repo.findMembers.mockRejectedValue(new TypeError('Sam Jones is gone'))

      await tellHousehold(planOf(SAM), [planned(10)], NOW)

      expect(logged).toHaveBeenCalledWith(
        'Telling the household about a plan failed:',
        'TypeError',
      )
    })
  })

  describe('noticesFor', () => {
    it('gives the person’s notices, newest first, and whether they’re told', async () => {
      await tellHousehold(planOf(SAM), [planned(10)], NOW)
      await tellHousehold(
        planOf(JO),
        [planned(13, '2026-10-27', 'breakfast')],
        later(5),
      )
      noticesOf(ALEX)[1].seenAt = later(6)

      const state = await noticesFor(ALEX.id, later(10))

      expect(state).toEqual({
        notices: [
          expect.objectContaining({
            from: 'Jo',
            meals: [dish(13, '2026-10-27', 'breakfast')],
            seen: false,
          }),
          expect.objectContaining({ from: 'Sam', seen: true }),
        ],
        noticesAt: later(10).toISOString(),
        planNotices: true,
      })
    })

    it('says when the person turned them off', async () => {
      await expect(noticesFor(KIM.id, NOW)).resolves.toEqual({
        notices: [],
        noticesAt: NOW.toISOString(),
        planNotices: false,
      })
    })

    it('gives the 30 newest from the last 14 days, deleting older ones first', async () => {
      await noticesFor(ALEX.id, NOW)

      const since = new Date(NOW.getTime() - 14 * DAY_MS)
      expect(repo.deleteOldNotices).toHaveBeenCalledWith(
        ALEX.id,
        since,
        30,
        READ_TX,
      )
      expect(repo.findNotices).toHaveBeenCalledWith(
        ALEX.id,
        HOUSEHOLD,
        since,
        30,
        READ_TX,
      )
      expect(repo.deleteOldNotices.mock.invocationCallOrder[0]).toBeLessThan(
        repo.findNotices.mock.invocationCallOrder[0],
      )
    })

    it('reads them, and when, in the household’s turn, by the database’s clock', async () => {
      // A change to the household is under way
      const lock = await holdLock()
      const reading = noticesFor(ALEX.id)
      await untilWaiting()
      clock = later(1)
      lock.letGo()
      await lock.done

      const { noticesAt } = await reading
      expect(readInTurn).toHaveBeenCalledWith(HOUSEHOLD, expect.any(Function))
      expect(repo.readClock).toHaveBeenCalledWith(READ_TX)
      expect(noticesAt).toBe(later(1).toISOString())
      expect(repo.findNotices).toHaveBeenCalledWith(
        ALEX.id,
        HOUSEHOLD,
        new Date(later(1).getTime() - 14 * DAY_MS),
        30,
        READ_TX,
      )
    })

    it('reads none for someone in no household, still deleting their old ones', async () => {
      members = [SAM, JO]

      await expect(noticesFor(ALEX.id, NOW)).resolves.toEqual({
        notices: [],
        noticesAt: NOW.toISOString(),
        planNotices: true,
      })
      expect(readInTurn).not.toHaveBeenCalled()
      expect(repo.findNotices).not.toHaveBeenCalled()
      expect(repo.deleteOldNotices).toHaveBeenCalledWith(
        ALEX.id,
        new Date(NOW.getTime() - 14 * DAY_MS),
        30,
        undefined,
      )
    })

    it('leaves out a notice whose dishes can’t be read', async () => {
      keep({
        userId: ALEX.id,
        householdId: HOUSEHOLD,
        actorId: SAM.id,
        actorName: 'Sam',
        meals: [{ date: 'Monday', slot: 'tea', title: 'Scones' }],
        // eslint-disable-next-line unicorn/no-null -- an empty column, as Prisma gives it
        seenAt: null,
        updatedAt: NOW,
      })

      await expect(bellOf(ALEX)).resolves.toEqual([])
    })
  })

  describe('seen, after a bell read while dishes were being added', () => {
    it('shows dishes added in a turn before it reads, and marks them seen', async () => {
      await tellHousehold(planOf(SAM), [planned(10)])
      const lock = await holdLock()
      const adding = tellHousehold(planOf(SAM), [planned(11)])
      const reading = noticesFor(ALEX.id)
      await untilWaiting()
      clock = later(1)
      lock.letGo()
      await Promise.all([lock.done, adding])
      const read = await reading

      expect(read.notices.map(notice => notice.meals)).toEqual([
        [dish(10), dish(11)],
      ])
      await opened(read)
      expect(noticesOf(ALEX)[0].seenAt).toEqual(later(30))
    })

    it('keeps dishes added in a turn after it reads new, though what it showed is seen', async () => {
      await tellHousehold(planOf(SAM), [planned(10)])
      const lock = await holdLock()
      const reading = noticesFor(ALEX.id)
      await untilWaiting()
      const adding = tellHousehold(planOf(SAM), [planned(11)])
      clock = later(1)
      lock.letGo()
      await Promise.all([lock.done, adding])
      const read = await reading

      expect(read.notices.map(notice => notice.meals)).toEqual([[dish(10)]])
      await opened(read)
      expect(seenOf(ALEX)).toEqual([
        { meals: [dish(10), dish(11)], seen: false },
      ])
    })
  })

  describe('markSeen', () => {
    it('marks the person’s notices seen, but those changed since they were read', async () => {
      const at = later(1)

      await markSeen(ALEX.id, [5, 6], at, later(2))

      expect(repo.markSeen).toHaveBeenCalledWith(ALEX.id, [5, 6], at, later(2))
    })
  })

  describe('setPlanNotices', () => {
    it('turns being told off or on for the person', async () => {
      await setPlanNotices(ALEX.id, false)

      expect(repo.setPlanNotices).toHaveBeenCalledWith(ALEX.id, false)
    })
  })
})

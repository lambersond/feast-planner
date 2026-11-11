/** @jest-environment node */
import { Prisma } from '@prisma/client'
import * as repository from './reminder-repository'
import { reminderFor, sendDueReminders, setReminder } from './reminder-service'
import { pushService } from '@/server/push'

jest.mock('server-only', () => ({}))
jest.mock('./reminder-repository', () => ({
  findReminder: jest.fn(),
  saveReminder: jest.fn(),
  deleteReminder: jest.fn(),
  findTimeZones: jest.fn(),
  findDue: jest.fn(),
  claim: jest.fn(),
  findHouseholds: jest.fn(),
  findDishes: jest.fn(),
}))
jest.mock('@/server/push', () => ({
  pushService: { notifyEach: jest.fn() },
}))

const repo = jest.mocked(repository)
const notifyEach = jest.mocked(pushService.notifyEach)

// 13:00 UTC is 8 AM in Chicago, 16 hours before its day ends
const AT = new Date('2026-06-10T13:00:00Z')
const TODAY = '2026-06-10'
const DAY = new Date(`${TODAY}T00:00:00Z`)
const CHICAGO = 'America/Chicago'
const DAY_LEFT = 16 * 3600

const due = (...userIds: number[]) =>
  userIds.map(userId => ({ userId, today: TODAY, timeZone: CHICAGO }))

const dish = (
  owner: { userId: number } | { householdId: number },
  slot: 'BREAKFAST' | 'LUNCH' | 'DINNER',
  title: string,
) => ({
  ...owner,
  date: DAY,
  slot,
  recipe: { title },
})

beforeEach(() => {
  repo.findTimeZones.mockResolvedValue([CHICAGO])
  repo.findDue.mockResolvedValueOnce(due(7, 8, 9)).mockResolvedValue([])
  repo.claim.mockImplementation(
    (async (reminders: unknown) => reminders) as never,
  )
  repo.findHouseholds.mockImplementation((async (userIds: number[]) =>
    userIds.flatMap(userId =>
      userId === 7 || userId === 8
        ? [
            {
              userId,
              householdId: 3,
              household: { members: [{ userId: 7 }, { userId: 8 }] },
            },
          ]
        : [],
    )) as never)
  repo.findDishes.mockResolvedValue([
    dish({ householdId: 3 }, 'DINNER', 'Chili'),
    dish({ householdId: 3 }, 'DINNER', 'Rice'),
    dish({ userId: 7 }, 'BREAKFAST', 'Pancakes'),
  ] as never)
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

describe('server/meal-reminder/reminder-service', () => {
  describe('reminderFor', () => {
    it('gives when the reminder comes while it’s on', async () => {
      repo.findReminder.mockResolvedValue({
        hour: 7,
        timeZone: 'America/Chicago',
      })

      await expect(reminderFor(7)).resolves.toEqual({
        on: true,
        hour: 7,
        timeZone: 'America/Chicago',
      })
    })

    it('says it’s off when there’s none', async () => {
      repo.findReminder.mockResolvedValue(undefined as never)

      await expect(reminderFor(7)).resolves.toEqual({ on: false })
    })
  })

  describe('setReminder', () => {
    it('saves the hour and zone when it’s turned on', async () => {
      await setReminder(7, { on: true, hour: 6, timeZone: 'Europe/London' })

      expect(repo.saveReminder).toHaveBeenCalledWith(7, 6, 'Europe/London')
      expect(repo.deleteReminder).not.toHaveBeenCalled()
    })

    it('forgets it when it’s turned off', async () => {
      await setReminder(7, { on: false })

      expect(repo.deleteReminder).toHaveBeenCalledWith(7)
      expect(repo.saveReminder).not.toHaveBeenCalled()
    })
  })

  describe('sendDueReminders', () => {
    it('finds the reminders at the hour it is in each zone, for the day there', async () => {
      await sendDueReminders(AT)

      expect(repo.findDue).toHaveBeenCalledWith(
        [{ timeZone: CHICAGO, hours: [8], today: TODAY }],
        0,
        100,
      )
    })

    it('marks them sent for the day before reading anyone’s meals', async () => {
      await sendDueReminders(AT)

      expect(repo.claim).toHaveBeenCalledWith(due(7, 8, 9))
      expect(repo.claim.mock.invocationCallOrder[0]).toBeLessThan(
        repo.findDishes.mock.invocationCallOrder[0],
      )
    })

    it('reads everyone’s meals at once, on their own plan and their household’s', async () => {
      await sendDueReminders(AT)

      expect(repo.findHouseholds).toHaveBeenCalledTimes(1)
      expect(repo.findDishes).toHaveBeenCalledTimes(1)
      expect(repo.findDishes).toHaveBeenCalledWith([
        ...due(7, 8).map(person => ({
          ...person,
          householdId: 3,
          memberIds: [7, 8],
        })),
        ...due(9).map(person => ({ ...person, memberIds: [9] })),
      ])
    })

    it('sends each person one notification of their day’s meals, for that day only, and nobody with none planned', async () => {
      await expect(sendDueReminders(AT)).resolves.toEqual({
        due: 3,
        sent: 2,
        empty: 1,
      })

      expect(notifyEach).toHaveBeenCalledTimes(1)
      expect(notifyEach).toHaveBeenCalledWith([
        {
          userId: 7,
          message: {
            title: 'Today’s meals',
            body: 'Breakfast: Pancakes · Dinner: Chili with Rice',
            url: '/',
          },
          ttl: DAY_LEFT,
        },
        {
          userId: 8,
          message: {
            title: 'Today’s meals',
            body: 'Dinner: Chili with Rice',
            url: '/',
          },
          ttl: DAY_LEFT,
        },
      ])
    })

    it('never sends one another run already sent that day', async () => {
      // Another run marked 7 and 8 first, though their meals are planned
      repo.claim.mockResolvedValue(due(9))
      repo.findDishes.mockResolvedValue([
        dish({ householdId: 3 }, 'DINNER', 'Chili'),
        dish({ userId: 7 }, 'BREAKFAST', 'Pancakes'),
        dish({ userId: 9 }, 'LUNCH', 'Soup'),
      ] as never)

      await expect(sendDueReminders(AT)).resolves.toEqual({
        due: 3,
        sent: 1,
        empty: 0,
      })

      expect(repo.findHouseholds).toHaveBeenCalledWith([9])
      expect(repo.findDishes).toHaveBeenCalledWith([
        { ...due(9)[0], memberIds: [9] },
      ])
      expect(notifyEach).toHaveBeenCalledWith([
        {
          userId: 9,
          message: expect.objectContaining({ body: 'Lunch: Soup' }),
          ttl: DAY_LEFT,
        },
      ])
    })

    it('reads no meals when every reminder was already sent', async () => {
      repo.claim.mockResolvedValue([])

      await sendDueReminders(AT)

      expect(repo.findDishes).not.toHaveBeenCalled()
      expect(notifyEach).not.toHaveBeenCalled()
    })

    it('sends a lot at a time, each after the last person of the one before', async () => {
      const lot = Array.from({ length: 100 }, (_, index) => index + 1)
      repo.findDue
        .mockReset()
        .mockResolvedValueOnce(due(...lot))
        .mockResolvedValueOnce(due(150))
        .mockResolvedValue([])

      await expect(sendDueReminders(AT)).resolves.toMatchObject({ due: 101 })

      expect(repo.findDue).toHaveBeenCalledTimes(2)
      expect(repo.findDue.mock.calls[1][1]).toBe(100)
      expect(repo.claim).toHaveBeenCalledTimes(2)
    })

    it('logs a lot that fails without anyone’s details, and carries on', async () => {
      const lot = Array.from({ length: 100 }, (_, index) => index + 1)
      repo.findDue
        .mockReset()
        .mockResolvedValueOnce(due(...lot))
        .mockResolvedValueOnce(due(150))
      repo.findDishes
        .mockRejectedValueOnce(
          new Prisma.PrismaClientKnownRequestError(
            'Invalid value for Chili Tacos',
            { code: 'P2010', clientVersion: '6' },
          ),
        )
        .mockResolvedValue([dish({ userId: 150 }, 'LUNCH', 'Soup')] as never)

      await expect(sendDueReminders(AT)).resolves.toEqual({
        due: 101,
        sent: 1,
        empty: 0,
      })

      expect(console.error).toHaveBeenCalledWith(
        'Sending meal reminders failed:',
        'P2010',
      )
      expect(JSON.stringify(jest.mocked(console.error).mock.calls)).not.toMatch(
        /Chili/,
      )
    })

    it('stops, logging it, when the reminders due can’t be read', async () => {
      repo.findDue.mockReset().mockRejectedValue(new TypeError('gone'))

      await expect(sendDueReminders(AT)).resolves.toEqual({
        due: 0,
        sent: 0,
        empty: 0,
      })
      expect(console.error).toHaveBeenCalledWith(
        'Finding meal reminders due failed:',
        'TypeError',
      )
    })

    it('reads nothing more when no hour began in anyone’s zone', async () => {
      // The second 1 AM, as Chicago's clocks fall back
      await sendDueReminders(new Date('2026-11-01T07:00:00Z'))

      expect(repo.findDue).not.toHaveBeenCalled()
    })

    it('runs nothing when nobody has a reminder, or the zones can’t be read', async () => {
      repo.findTimeZones.mockResolvedValueOnce([])
      await sendDueReminders(AT)
      repo.findTimeZones.mockRejectedValueOnce(new Error('gone'))
      await expect(sendDueReminders(AT)).resolves.toEqual({
        due: 0,
        sent: 0,
        empty: 0,
      })

      expect(repo.findDue).not.toHaveBeenCalled()
    })
  })
})

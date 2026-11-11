/** @jest-environment node */
import { NextRequest } from 'next/server'
import { sendNotification } from 'web-push'
import * as repository from '../reminder-repository'
import { GET } from '@/app/api/cron/reminders/route'
import { findDevices } from '@/server/push/push-repository'
import type { DueHours, DueReminder } from '../types'

jest.mock('server-only', () => ({}))
jest.mock('web-push', () => ({
  ...jest.requireActual('web-push'),
  sendNotification: jest.fn(),
}))
jest.mock('@/server/push/push-repository', () => ({
  findDevices: jest.fn(),
  deleteDevice: jest.fn(),
}))
jest.mock('../reminder-repository', () => ({
  findTimeZones: jest.fn(),
  findDue: jest.fn(),
  claim: jest.fn(),
  findHouseholds: jest.fn(),
  findDishes: jest.fn(),
}))

const repo = jest.mocked(repository)
const send = jest.mocked(sendNotification)

const SECRET = 'a-long-random-cron-secret'
const CHICAGO = 'America/Chicago'
// 8 AM in Chicago, 2 PM in London
const EIGHT_AM = new Date('2026-06-10T13:00:00Z')
const TODAY = new Date('2026-06-10T00:00:00Z')

// Alex (7) and Sam (8) share a household; Jo (9) is in none and has
// nothing planned; Lee (10) is reminded at 9 AM
type Stored = { hour: number; timeZone: string; lastSentOn?: string }
let reminders: Map<number, Stored>

const PHONES = [7, 8, 9, 10].map(userId => ({
  userId,
  endpoint: `https://fcm.googleapis.com/fcm/send/phone-${userId}`,
  p256dh: `key-${userId}`,
  auth: `auth-${userId}`,
}))

// Whether a reminder wasn't sent yet for the day
const unsent = (reminder: Stored | undefined, today: string) =>
  reminder !== undefined &&
  (!reminder.lastSentOn || reminder.lastSentOn < today)

// The database, as the repository's SQL reads and writes it
function storeReminders() {
  reminders = new Map([
    [7, { hour: 8, timeZone: CHICAGO }],
    [8, { hour: 8, timeZone: CHICAGO }],
    [9, { hour: 8, timeZone: CHICAGO }],
    [10, { hour: 9, timeZone: CHICAGO }],
  ])
  repo.findTimeZones.mockImplementation(async () => [
    ...new Set([...reminders.values()].map(reminder => reminder.timeZone)),
  ])
  repo.findDue.mockImplementation(((
    due: DueHours[],
    after: number,
    take: number,
  ) =>
    Promise.resolve(
      [...reminders]
        .flatMap(([userId, reminder]) => {
          const zone = due.find(
            ({ timeZone, hours }) =>
              timeZone === reminder.timeZone && hours.includes(reminder.hour),
          )
          return zone && userId > after && unsent(reminder, zone.today)
            ? [{ userId, today: zone.today, timeZone: reminder.timeZone }]
            : []
        })
        .slice(0, take),
    )) as never)
  repo.claim.mockImplementation(((due: DueReminder[]) =>
    Promise.resolve(
      due.filter(({ userId, today }) => {
        const reminder = reminders.get(userId)
        if (!reminder || !unsent(reminder, today)) return false
        reminders.set(userId, { ...reminder, lastSentOn: today })
        return true
      }),
    )) as never)
  repo.findHouseholds.mockImplementation(((userIds: number[]) =>
    Promise.resolve(
      userIds
        .filter(userId => userId === 7 || userId === 8)
        .map(userId => ({
          userId,
          householdId: 3,
          household: { members: [{ userId: 7 }, { userId: 8 }] },
        })),
    )) as never)
  repo.findDishes.mockResolvedValue([
    { userId: 7, date: TODAY, slot: 'BREAKFAST', recipe: { title: 'Oats' } },
    { householdId: 3, date: TODAY, slot: 'DINNER', recipe: { title: 'Chili' } },
    { householdId: 3, date: TODAY, slot: 'DINNER', recipe: { title: 'Rice' } },
    { householdId: 3, date: TODAY, slot: 'DINNER', recipe: { title: 'Salad' } },
  ] as never)
}

const run = () =>
  GET(
    new NextRequest('http://localhost/api/cron/reminders', {
      headers: { authorization: `Bearer ${SECRET}` },
    }),
  )

// What each phone was sent
const sent = () =>
  send.mock.calls.map(([device, payload]) => [
    device.endpoint.split('-').at(-1),
    JSON.parse(String(payload)),
  ])

beforeEach(() => {
  jest.useFakeTimers({
    now: EIGHT_AM,
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout'],
  })
  process.env.CRON_SECRET = SECRET
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'BPublicVapidKey'
  process.env.VAPID_PRIVATE_KEY = 'privateVapidKey'
  storeReminders()
  jest
    .mocked(findDevices)
    .mockImplementation(async userIds =>
      PHONES.filter(phone => userIds.includes(phone.userId)),
    )
  send.mockResolvedValue({ statusCode: 201, body: '', headers: {} })
})

afterEach(() => {
  jest.useRealTimers()
  delete process.env.CRON_SECRET
  delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  delete process.env.VAPID_PRIVATE_KEY
})

describe('the daily reminder of the day’s meals', () => {
  it('notifies each person due once, with their own plan’s meals and their household’s, and nobody with none', async () => {
    const response = await run()

    await expect(response.json()).resolves.toEqual({
      due: 3,
      sent: 2,
      empty: 1,
    })
    expect(sent()).toEqual([
      [
        '7',
        {
          title: 'Today’s meals',
          body: 'Breakfast: Oats · Dinner: Chili with Rice and Salad',
          url: '/',
        },
      ],
      [
        '8',
        {
          title: 'Today’s meals',
          body: 'Dinner: Chili with Rice and Salad',
          url: '/',
        },
      ],
    ])
    // Each to be delivered by the end of the day in Chicago, 16 hours on,
    // or not at all
    expect(send.mock.calls.map(call => call[2]?.TTL)).toEqual([
      16 * 3600,
      16 * 3600,
    ])
    // Everyone's devices are found together
    expect(findDevices).toHaveBeenCalledTimes(1)
  })

  it('sends nothing more when the run is retried that hour', async () => {
    await run()
    send.mockClear()

    const again = await run()

    await expect(again.json()).resolves.toEqual({ due: 0, sent: 0, empty: 0 })
    expect(send).not.toHaveBeenCalled()
  })

  it('sends nothing twice when two runs overlap', async () => {
    const [first, second] = await Promise.all([run(), run()])
    const counts = await Promise.all([first.json(), second.json()])

    expect(counts.reduce((total, count) => total + count.sent, 0)).toBe(2)
    expect(sent().map(([phone]) => phone)).toEqual(['7', '8'])
  })

  it('sends the next hour’s reminders at the next hour', async () => {
    await run()
    send.mockClear()
    jest.setSystemTime(new Date('2026-06-10T14:00:00Z'))
    repo.findDishes.mockResolvedValue([
      { userId: 10, date: TODAY, slot: 'LUNCH', recipe: { title: 'Soup' } },
    ] as never)

    const response = await run()

    await expect(response.json()).resolves.toEqual({
      due: 1,
      sent: 1,
      empty: 0,
    })
    expect(sent()).toEqual([
      ['10', expect.objectContaining({ body: 'Lunch: Soup' })],
    ])
  })
})

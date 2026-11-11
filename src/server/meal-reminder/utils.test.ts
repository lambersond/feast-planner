/** @jest-environment node */
import {
  dishesFor,
  dueHours,
  dueHoursIn,
  reminderMessage,
  secondsLeft,
} from './utils'
import type { PlannedDish, ReminderDish } from './types'

const CHICAGO = 'America/Chicago'

const dish = (
  slot: ReminderDish['slot'],
  title: string,
  plan: ReminderDish['plan'] = 'household',
): ReminderDish => ({ slot, title, plan })

describe('server/meal-reminder/utils', () => {
  describe('dueHours', () => {
    it.each([
      // 13:00 UTC is 8 AM in Chicago, in daylight time
      ['on the hour', '2026-06-10T13:00:00Z', [8], '2026-06-10'],
      ['started a little late', '2026-06-10T13:04:31Z', [8], '2026-06-10'],
      ['started a little early', '2026-06-10T12:57:00Z', [8], '2026-06-10'],
      // 05:00 UTC is midnight in Chicago, the first hour of its next day
      ['at midnight there', '2026-06-11T05:00:00Z', [0], '2026-06-11'],
    ])(
      'sends the reminders at the hour it is in their time zone, run %s',
      (_, at, hours, today) => {
        expect(dueHours(CHICAGO, new Date(at))).toEqual({
          timeZone: CHICAGO,
          hours,
          today,
        })
      },
    )

    it('takes the day where they are, not in UTC', () => {
      // Still the 10th in Chicago, though the 11th in UTC
      expect(dueHours(CHICAGO, new Date('2026-06-11T03:00:00Z'))).toEqual({
        timeZone: CHICAGO,
        hours: [22],
        today: '2026-06-10',
      })
      // Already the 11th in Tokyo
      expect(
        dueHours('Asia/Tokyo', new Date('2026-06-10T22:00:00Z')),
      ).toMatchObject({ hours: [7], today: '2026-06-11' })
    })

    it('sends an hour the clocks skip as they spring forward at the next one', () => {
      // On March 8, 2026, Chicago's clocks went from 2 AM straight to 3 AM
      expect(dueHours(CHICAGO, new Date('2026-03-08T07:00:00Z'))).toEqual({
        timeZone: CHICAGO,
        hours: [1],
        today: '2026-03-08',
      })
      expect(dueHours(CHICAGO, new Date('2026-03-08T08:00:00Z'))).toEqual({
        timeZone: CHICAGO,
        hours: [2, 3],
        today: '2026-03-08',
      })
      expect(dueHours(CHICAGO, new Date('2026-03-08T09:00:00Z')).hours).toEqual(
        [4],
      )
    })

    it('sends an hour the clocks go through twice as they fall back once', () => {
      // On November 1, 2026, Chicago's clocks went from 2 AM back to 1 AM
      const runs = [
        '2026-11-01T06:00:00Z', // 1 AM, daylight time
        '2026-11-01T07:00:00Z', // 1 AM again, standard time
        '2026-11-01T08:00:00Z', // 2 AM
      ].map(at => dueHours(CHICAGO, new Date(at)).hours)

      expect(runs).toEqual([[1], [], [2]])
    })

    it('sends no reminder for an hour skipped just before midnight, as the next is tomorrow', () => {
      // On March 28, 2026, Nuuk's clocks went from 11 PM to midnight on the
      // 29th
      const runs = ['2026-03-29T00:00:00Z', '2026-03-29T01:00:00Z'].map(at =>
        dueHours('America/Nuuk', new Date(at)),
      )

      expect(runs).toEqual([
        { timeZone: 'America/Nuuk', hours: [22], today: '2026-03-28' },
        { timeZone: 'America/Nuuk', hours: [0], today: '2026-03-29' },
      ])
    })

    it('sends half an hour after the hour where clocks are half an hour off', () => {
      // 07:00 UTC is 12:30 PM in India
      expect(
        dueHours('Asia/Kolkata', new Date('2026-06-10T07:00:00Z')),
      ).toMatchObject({ hours: [12], today: '2026-06-10' })
    })

    it('covers every hour of a day once, across a day of runs', () => {
      const hours = Array.from(
        { length: 24 },
        (_, run) =>
          dueHours(CHICAGO, new Date(Date.UTC(2026, 5, 10, 5 + run))).hours,
      ).flat()

      expect(hours).toEqual(Array.from({ length: 24 }, (_, hour) => hour))
    })
  })

  describe('dueHoursIn', () => {
    it('gives each time zone’s due hours, leaving out one it can’t read', () => {
      const at = new Date('2026-06-10T13:00:00Z')

      expect(dueHoursIn([CHICAGO, 'Not/A_Zone', 'Europe/London'], at)).toEqual([
        { timeZone: CHICAGO, hours: [8], today: '2026-06-10' },
        { timeZone: 'Europe/London', hours: [14], today: '2026-06-10' },
      ])
    })

    it('leaves out a zone where no hour began since the last run', () => {
      // The second 1 AM as Chicago's clocks fall back
      expect(dueHoursIn([CHICAGO], new Date('2026-11-01T07:00:00Z'))).toEqual(
        [],
      )
    })
  })

  describe('secondsLeft', () => {
    it.each([
      // 8 AM in Chicago, 16 hours before midnight there
      [
        'the rest of the day',
        '2026-06-10',
        CHICAGO,
        '2026-06-10T13:00:00Z',
        57_600,
      ],
      [
        'the rest of the day where they are',
        '2026-06-11',
        'Asia/Tokyo',
        '2026-06-10T22:00:00Z',
        61_200,
      ],
      // Midnight in Chicago as its clocks fall back: a day of 25 hours
      [
        'a day the clocks fall back',
        '2026-11-01',
        CHICAGO,
        '2026-11-01T05:00:00Z',
        90_000,
      ],
      // 10 PM in Nuuk, an hour before its clocks spring forward to midnight
      [
        'a day the clocks spring forward at its end',
        '2026-03-28',
        'America/Nuuk',
        '2026-03-29T00:00:00Z',
        3600,
      ],
      [
        'nothing once the day is over',
        '2026-06-10',
        CHICAGO,
        '2026-06-11T05:00:01Z',
        0,
      ],
    ])('gives %s', (_, today, timeZone, at, seconds) => {
      expect(secondsLeft(today, timeZone, new Date(at))).toBe(seconds)
    })
  })

  describe('dishesFor', () => {
    const planned: PlannedDish[] = [
      { householdId: 3, date: '2026-06-10', slot: 'dinner', title: 'Chili' },
      { userId: 7, date: '2026-06-10', slot: 'lunch', title: 'Soup' },
      // Someone else's plan, another household's, and another day
      { userId: 8, date: '2026-06-10', slot: 'lunch', title: 'Salad' },
      { householdId: 4, date: '2026-06-10', slot: 'dinner', title: 'Tacos' },
      { householdId: 3, date: '2026-06-11', slot: 'dinner', title: 'Stew' },
    ]

    it('gives the dishes on their household’s plan and their own for their day', () => {
      expect(
        dishesFor(
          {
            userId: 7,
            today: '2026-06-10',
            timeZone: CHICAGO,
            householdId: 3,
            memberIds: [7, 8],
          },
          planned,
        ),
      ).toEqual([
        { slot: 'dinner', title: 'Chili', plan: 'household' },
        { slot: 'lunch', title: 'Soup', plan: 'me' },
      ])
    })

    it('gives only their own out of a household', () => {
      expect(
        dishesFor(
          { userId: 7, today: '2026-06-10', timeZone: CHICAGO, memberIds: [7] },
          planned,
        ),
      ).toEqual([{ slot: 'lunch', title: 'Soup', plan: 'me' }])
    })
  })

  describe('reminderMessage', () => {
    it('says the day’s meals in the order they’re eaten, each with its sides, opening the home page', () => {
      expect(
        reminderMessage([
          dish('dinner', 'Chili'),
          dish('breakfast', 'Pancakes'),
          dish('dinner', 'Rice'),
          dish('lunch', 'Tomato Soup'),
          dish('dinner', 'Salad'),
        ]),
      ).toEqual({
        title: 'Today’s meals',
        body: 'Breakfast: Pancakes · Lunch: Tomato Soup · Dinner: Chili with Rice and Salad',
        url: '/',
      })
    })

    it.each([
      [['Chili'], 'Dinner: Chili'],
      [['Chili', 'Rice'], 'Dinner: Chili with Rice'],
      [
        ['Chili', 'Rice', 'Salad', 'Bread'],
        'Dinner: Chili with Rice, Salad, and Bread',
      ],
      [['Chili', 'Chili', 'Rice'], 'Dinner: Chili with Rice'],
    ])('joins a meal’s dishes %p as the app does', (titles, body) => {
      expect(
        reminderMessage(titles.map(title => dish('dinner', title)))?.body,
      ).toBe(body)
    })

    it('says the household’s meal, then their own, when both plan one', () => {
      expect(
        reminderMessage([
          dish('dinner', 'Salad', 'me'),
          dish('dinner', 'Chili'),
          dish('dinner', 'Rice'),
        ])?.body,
      ).toBe('Dinner: Chili with Rice; Salad')
    })

    it('trims a long day to fit a notification', () => {
      const body = reminderMessage(
        Array.from({ length: 30 }, (_, index) =>
          dish('dinner', `Side dish number ${index + 1}`),
        ),
      )?.body

      expect(body?.length).toBeLessThanOrEqual(200)
      expect(body).toMatch(/^Dinner: Side dish number 1 with Side dish/)
      expect(body).toMatch(/\S…$/)
    })

    it.each([
      // An emoji where the body is cut, taking two places, or three with the
      // mark that shows it in colour
      ['leaves out an emoji that doesn’t fit', 190, ''],
      ['keeps an emoji that fits whole', 188, '🌶️'],
    ])('%s, never cutting it in two', (_, length, kept) => {
      const title = `${'x'.repeat(length)}🌶️ Chili`

      const body = reminderMessage([dish('dinner', title)])?.body

      expect(body).toBe(`Dinner: ${'x'.repeat(length)}${kept}…`)
      expect(body?.isWellFormed()).toBe(true)
    })

    it('says nothing when nothing’s planned', () => {
      expect(reminderMessage([])).toBeUndefined()
    })
  })
})

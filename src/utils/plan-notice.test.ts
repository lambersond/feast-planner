import { noticeWhen, planNoticeText, planNoticeUrl } from './plan-notice'
import type { PlanNoticeMeal } from '@/schemas/household-schema'

// Saturday, October 24, 2026, at 9am where the tests run
const NOW = new Date(2026, 9, 24, 9)

const dish = (
  date: string,
  slot: PlanNoticeMeal['slot'],
  title = 'Chicken Tacos',
): PlanNoticeMeal => ({ date, slot, title })

const from = 'Sam'

// A time in October 2026 where the tests run, as the server sends it
const at = (day: number, hour: number, minute = 0, second = 0) =>
  new Date(2026, 9, day, hour, minute, second).toISOString()

// Breakfast, lunch and dinner on one day
const allDay = (date: string) => [
  dish(date, 'breakfast', 'Pancakes'),
  dish(date, 'lunch', 'Soup'),
  dish(date, 'dinner', 'Chicken Tacos'),
]

describe('utils/plan-notice', () => {
  describe('planNoticeText', () => {
    describe('one dish', () => {
      it.each([
        [dish('2026-10-24', 'dinner'), 'to dinner tonight'],
        [dish('2026-10-24', 'breakfast'), 'to breakfast today'],
        [dish('2026-10-25', 'lunch'), 'to lunch tomorrow'],
        [dish('2026-10-26', 'dinner'), 'to dinner on Monday'],
        // A week or more away, or passed, by its date
        [dish('2026-10-31', 'dinner'), 'to dinner on Sat, Oct 31'],
        [dish('2026-10-23', 'dinner'), 'to dinner on Fri, Oct 23'],
      ])('says which dish, and when it is (%#)', (meal, when) => {
        expect(planNoticeText({ from, meals: [meal] }, NOW)).toBe(
          `Sam added Chicken Tacos ${when}`,
        )
      })

      it('says the date without now, as the server does', () => {
        expect(
          planNoticeText({ from, meals: [dish('2026-10-24', 'dinner')] }),
        ).toBe('Sam added Chicken Tacos to dinner on Sat, Oct 24')
      })
    })

    describe('several dishes at one meal', () => {
      const meals = [
        dish('2026-10-24', 'dinner', 'Chicken Tacos'),
        dish('2026-10-24', 'dinner', 'Rice'),
      ]

      it('counts the dishes, for the meal', () => {
        expect(planNoticeText({ from, meals }, NOW)).toBe(
          'Sam planned 2 dishes for dinner tonight',
        )
      })

      it('counts every dish at the meal', () => {
        const three = [...meals, dish('2026-10-24', 'dinner', 'Salad')]

        expect(planNoticeText({ from, meals: three }, NOW)).toBe(
          'Sam planned 3 dishes for dinner tonight',
        )
      })

      it('says the meal’s date without now', () => {
        expect(planNoticeText({ from, meals })).toBe(
          'Sam planned 2 dishes for dinner on Sat, Oct 24',
        )
      })
    })

    describe('several meals on one day', () => {
      it.each([
        ['2026-10-24', 'today'],
        ['2026-10-25', 'tomorrow'],
        ['2026-10-26', 'Monday'],
        ['2026-10-31', 'Sat, Oct 31'],
      ])('counts the meals, for the day (%s)', (date, when) => {
        expect(planNoticeText({ from, meals: allDay(date) }, NOW)).toBe(
          `Sam planned 3 meals for ${when}`,
        )
      })

      it('counts two meals of a day as meals, not dishes', () => {
        const lunchAndDinner = [
          dish('2026-10-25', 'dinner', 'Chicken Tacos'),
          dish('2026-10-25', 'lunch', 'Soup'),
        ]

        expect(planNoticeText({ from, meals: lunchAndDinner }, NOW)).toBe(
          'Sam planned 2 meals for tomorrow',
        )
      })

      it('says the day’s date without now', () => {
        expect(planNoticeText({ from, meals: allDay('2026-10-25') })).toBe(
          'Sam planned 3 meals for Sun, Oct 25',
        )
      })
    })

    describe('several days', () => {
      const meals = [
        dish('2026-10-31', 'dinner'),
        dish('2026-10-27', 'dinner'),
        dish('2026-10-28', 'dinner'),
        dish('2026-10-29', 'lunch'),
        dish('2026-10-30', 'dinner'),
      ]

      it('counts the meals from the first day to the last, with or without now', () => {
        const text = 'Sam planned 5 meals for Oct 27 – Oct 31'
        expect(planNoticeText({ from, meals }, NOW)).toBe(text)
        expect(planNoticeText({ from, meals })).toBe(text)
      })

      it('counts a meal of a day once, however many dishes it has', () => {
        const twoMeals = [
          dish('2026-10-24', 'dinner', 'Chicken Tacos'),
          dish('2026-10-25', 'lunch', 'Soup'),
          dish('2026-10-24', 'dinner', 'Rice'),
        ]

        expect(planNoticeText({ from, meals: twoMeals }, NOW)).toBe(
          'Sam planned 2 meals for Oct 24 – Oct 25',
        )
      })
    })

    it('says only who planned when it has no dishes', () => {
      expect(planNoticeText({ from, meals: [] }, NOW)).toBe('Sam planned meals')
    })
  })

  describe('planNoticeUrl', () => {
    it('opens the week of its first day, on the household’s plan', () => {
      expect(
        planNoticeUrl([
          dish('2026-11-02', 'dinner'),
          dish('2026-10-28', 'lunch'),
        ]),
      ).toBe('/week?start=2026-10-25&plan=household')
      // A Sunday starts its own week
      expect(planNoticeUrl([dish('2026-10-25', 'dinner')])).toBe(
        '/week?start=2026-10-25&plan=household',
      )
    })

    it('opens this week without dishes', () => {
      expect(planNoticeUrl([])).toBe('/week?plan=household')
    })
  })

  describe('noticeWhen', () => {
    it.each([
      [at(24, 9), 'Just now'],
      [at(24, 8, 59, 30), 'Just now'],
      [at(24, 8, 59), '1 min ago'],
      [at(24, 8, 5), '55 min ago'],
      [at(24, 8), '1 hr ago'],
      [at(24, 0, 30), '8 hr ago'],
      [at(23, 23), 'Yesterday'],
      [at(23, 1), 'Yesterday'],
      [at(22, 23), 'Oct 22'],
      [at(12, 9), 'Oct 12'],
    ])('says when %s was, from 9am on the 24th', (updatedAt, said) => {
      expect(noticeWhen(updatedAt, NOW)).toBe(said)
    })

    it('says a time on the server a little ahead is just now', () => {
      expect(noticeWhen(at(24, 9, 2), NOW)).toBe('Just now')
    })

    it('counts minutes across midnight, rather than saying yesterday', () => {
      const justAfter = new Date(2026, 9, 24, 0, 5)
      expect(noticeWhen(at(23, 23, 55), justAfter)).toBe('10 min ago')
    })
  })
})

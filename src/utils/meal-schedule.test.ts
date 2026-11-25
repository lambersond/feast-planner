import {
  addDays,
  compareMealTimes,
  dateLabel,
  dayFrom,
  dayLabel,
  dayName,
  daysBetween,
  daysFrom,
  fromDateKey,
  groupByDay,
  isMealOver,
  mealName,
  mealPhrase,
  mealTitle,
  mealWhen,
  openMealTimes,
  planningDays,
  recentDayName,
  toDateKey,
} from './meal-schedule'

// Saturday, October 10, 2026, in whatever time zone the tests run in
const at = (hours: number, minutes = 0) => new Date(2026, 9, 10, hours, minutes)

describe('utils/meal-schedule', () => {
  describe('day keys', () => {
    it('names the local day', () => {
      expect(toDateKey(at(0))).toBe('2026-10-10')
      expect(toDateKey(at(23, 59))).toBe('2026-10-10')
      expect(fromDateKey('2026-10-10')).toEqual(at(0))
    })

    it('counts days across months and years', () => {
      expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
      expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
      expect(daysBetween('2026-10-10', '2026-11-08')).toBe(29)
      expect(daysBetween('2026-10-10', '2026-10-09')).toBe(-1)
      expect(daysFrom('2026-10-30', 3)).toEqual([
        '2026-10-30',
        '2026-10-31',
        '2026-11-01',
      ])
    })
  })

  it('starts from today unless given a later day', () => {
    expect(dayFrom(undefined, '2026-10-10')).toBe('2026-10-10')
    expect(dayFrom('2026-10-09', '2026-10-10')).toBe('2026-10-10')
    expect(dayFrom('2026-10-12', '2026-10-10')).toBe('2026-10-12')
  })

  describe('planningDays', () => {
    it.each([
      ['four weeks ahead', '2026-10-12', 28, '2026-11-06'],
      ['as far as a later day', '2026-12-01', 53, '2026-12-01'],
    ])('reaches %s', (_, furthest, count, last) => {
      const days = planningDays('2026-10-10', furthest)

      expect(days).toHaveLength(count)
      expect(days[0]).toBe('2026-10-10')
      expect(days.at(-1)).toBe(last)
    })
  })

  it('sorts meals by day, then breakfast, lunch and dinner', () => {
    const meals = [
      { date: '2026-10-11', slot: 'breakfast' as const },
      { date: '2026-10-10', slot: 'dinner' as const },
      { date: '2026-10-10', slot: 'breakfast' as const },
      { date: '2026-10-10', slot: 'lunch' as const },
    ]

    expect(meals.toSorted(compareMealTimes)).toEqual([
      { date: '2026-10-10', slot: 'breakfast' },
      { date: '2026-10-10', slot: 'lunch' },
      { date: '2026-10-10', slot: 'dinner' },
      { date: '2026-10-11', slot: 'breakfast' },
    ])
  })

  it('lists each meal’s main dish first, then the rest as planned', () => {
    const meals = [
      { id: 1, date: '2026-10-10', slot: 'dinner' as const },
      { id: 4, date: '2026-10-10', slot: 'dinner' as const },
      { id: 3, date: '2026-10-10', slot: 'dinner' as const, main: true },
    ]

    expect(groupByDay(meals)[0].slots[0].meals.map(meal => meal.id)).toEqual([
      3, 1, 4,
    ])
  })

  it('groups meals by day, then by meal of the day', () => {
    const meals = [
      { id: 1, date: '2026-10-11', slot: 'dinner' as const },
      { id: 2, date: '2026-10-10', slot: 'dinner' as const },
      { id: 3, date: '2026-10-10', slot: 'lunch' as const },
      { id: 4, date: '2026-10-10', slot: 'dinner' as const },
    ]

    expect(groupByDay(meals)).toEqual([
      {
        date: '2026-10-10',
        slots: [
          { date: '2026-10-10', slot: 'lunch', meals: [meals[2]] },
          { date: '2026-10-10', slot: 'dinner', meals: [meals[1], meals[3]] },
        ],
      },
      {
        date: '2026-10-11',
        slots: [{ date: '2026-10-11', slot: 'dinner', meals: [meals[0]] }],
      },
    ])
  })

  describe('isMealOver', () => {
    it.each([
      ['breakfast', at(10, 59), false],
      ['breakfast', at(11), true],
      ['lunch', at(14, 59), false],
      ['lunch', at(15), true],
      ['dinner', at(20, 59), false],
      ['dinner', at(21), true],
    ] as const)('%s at %s: %s', (slot, now, over) => {
      expect(isMealOver({ date: '2026-10-10', slot }, now)).toBe(over)
    })

    it('counts whole days before and after today', () => {
      expect(isMealOver({ date: '2026-10-09', slot: 'dinner' }, at(8))).toBe(
        true,
      )
      expect(
        isMealOver({ date: '2026-10-11', slot: 'breakfast' }, at(23)),
      ).toBe(false)
    })
  })

  describe('openMealTimes', () => {
    it('fills the chosen meals day by day', () => {
      expect(
        openMealTimes(3, {
          start: '2026-10-10',
          slots: ['dinner', 'lunch'],
          now: at(8),
        }),
      ).toEqual([
        { date: '2026-10-10', slot: 'lunch' },
        { date: '2026-10-10', slot: 'dinner' },
        { date: '2026-10-11', slot: 'lunch' },
      ])
    })

    it('skips meals that are over or already planned', () => {
      expect(
        openMealTimes(2, {
          start: '2026-10-10',
          slots: ['dinner'],
          taken: [
            { date: '2026-10-11', slot: 'dinner' },
            { date: '2026-10-11', slot: 'lunch' },
          ],
          now: at(21, 30),
        }),
      ).toEqual([
        { date: '2026-10-12', slot: 'dinner' },
        { date: '2026-10-13', slot: 'dinner' },
      ])
    })

    it('starts from today when the start has passed', () => {
      expect(
        openMealTimes(1, {
          start: '2026-10-01',
          slots: ['breakfast'],
          now: at(8),
        }),
      ).toEqual([{ date: '2026-10-10', slot: 'breakfast' }])
    })

    it('starts on a later day', () => {
      expect(
        openMealTimes(1, {
          start: '2026-10-12',
          slots: ['breakfast'],
          now: at(8),
        }),
      ).toEqual([{ date: '2026-10-12', slot: 'breakfast' }])
    })

    it('always finds room, even when every day is taken', () => {
      const taken = daysFrom('2026-10-10', 30).map(date => ({
        date,
        slot: 'dinner' as const,
      }))

      const times = openMealTimes(2, {
        start: '2026-10-10',
        slots: ['dinner'],
        taken,
        now: at(8),
      })

      expect(times).toEqual([
        { date: '2026-11-09', slot: 'dinner' },
        { date: '2026-11-10', slot: 'dinner' },
      ])
    })

    it('finds nothing without a meal to fill', () => {
      expect(
        openMealTimes(2, { start: '2026-10-10', slots: [], now: at(8) }),
      ).toEqual([])
    })
  })

  describe('names', () => {
    it('names days near today', () => {
      expect(dayName('2026-10-10', at(9))).toBe('Today')
      expect(dayName('2026-10-11', at(9))).toBe('Tomorrow')
      expect(dayName('2026-10-12', at(9))).toBe('Monday')
      expect(dayLabel('2026-10-10', at(9))).toBe('Today, Oct 10')
      expect(dayLabel('2026-10-12', at(9))).toBe('Mon, Oct 12')
    })

    it('names a day by its date, however near it is', () => {
      expect(dateLabel('2026-10-10')).toBe('Sat, Oct 10')
      expect(dateLabel('2026-10-28')).toBe('Wed, Oct 28')
    })

    it('names a meal by its day for a page’s title, however near it is', () => {
      expect(mealTitle({ date: '2026-11-25', slot: 'dinner' })).toBe(
        'Dinner, Wed Nov 25',
      )
    })

    it.each([
      [{ date: '2026-10-10', slot: 'dinner' }, 'Dinner tonight'],
      [{ date: '2026-10-10', slot: 'lunch' }, 'Lunch today'],
      [{ date: '2026-10-11', slot: 'breakfast' }, 'Breakfast tomorrow'],
      [{ date: '2026-10-16', slot: 'dinner' }, 'Dinner on Friday'],
      [{ date: '2026-10-17', slot: 'dinner' }, 'Dinner on Sat, Oct 17'],
    ] as const)('says when %o is', (meal, when) => {
      expect(mealWhen(meal, at(9))).toBe(when)
    })

    it.each([
      [{ date: '2026-10-10', slot: 'dinner' }, 'dinner tonight'],
      // Only the meal is lowered, not the day after it
      [{ date: '2026-10-17', slot: 'dinner' }, 'dinner on Sat, Oct 17'],
    ] as const)('says when %o is in a sentence', (meal, phrase) => {
      expect(mealPhrase(meal, at(9))).toBe(phrase)
    })

    it('names the days just gone', () => {
      expect(recentDayName('2026-10-09', at(9))).toBe('Yesterday')
      expect(recentDayName('2026-10-07', at(9))).toBe('Wednesday')
      expect(recentDayName('2026-10-10', at(9))).toBe('Today')
    })

    it.each([
      [{ date: '2026-10-10', slot: 'dinner' }, 'tonight’s dinner'],
      [{ date: '2026-10-10', slot: 'breakfast' }, 'today’s breakfast'],
      [{ date: '2026-10-09', slot: 'dinner' }, 'yesterday’s dinner'],
      [{ date: '2026-10-06', slot: 'lunch' }, 'Tuesday’s lunch'],
      [{ date: '2026-10-04', slot: 'dinner' }, 'Sunday’s dinner'],
      // A week back, Saturday is another one's
      [{ date: '2026-10-03', slot: 'dinner' }, 'dinner on Sat, Oct 3'],
      [{ date: '2026-10-12', slot: 'dinner' }, 'dinner on Mon, Oct 12'],
    ] as const)('names the meal %o in a sentence', (meal, name) => {
      expect(mealName(meal, at(9))).toBe(name)
    })
  })
})

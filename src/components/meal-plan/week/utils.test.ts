import {
  dishMenuHeading,
  getsDishMenu,
  movedMessage,
  removedMessage,
} from './utils'

// Wednesday, October 14, 2026 at noon, after breakfast
const NOW = new Date(2026, 9, 14, 12)

describe('components/meal-plan/week/utils', () => {
  it.each([
    ['a dish to come', undefined, true],
    ['a dish missed', undefined, true],
    ['a dish cooked', '2026-10-12', false],
  ])('gives a menu to %s', (_, cookedOn, menu) => {
    expect(
      getsDishMenu({
        id: 1,
        recipeId: 1,
        date: '2026-10-12',
        slot: 'dinner',
        ...(cookedOn && { cookedOn }),
      }),
    ).toBe(menu)
  })

  it.each([
    ['tonight’s dinner', '2026-10-14', 'dinner', 'Chili · Dinner tonight'],
    ['Friday’s lunch', '2026-10-16', 'lunch', 'Chili · Lunch on Friday'],
    [
      'yesterday’s dinner, missed',
      '2026-10-13',
      'dinner',
      'Chili · Yesterday’s dinner, missed',
    ],
    [
      'today’s breakfast, over',
      '2026-10-14',
      'breakfast',
      'Chili · Today’s breakfast, missed',
    ],
    [
      'a dinner a few days gone',
      '2026-10-11',
      'dinner',
      'Chili · Sunday’s dinner, missed',
    ],
  ] as const)('heads the menu of %s', (_, date, slot, heading) => {
    expect(dishMenuHeading('Chili', { date, slot }, NOW)).toBe(heading)
  })

  it('says where a dish moved to', () => {
    expect(
      movedMessage('Chili', { date: '2026-10-15', slot: 'dinner' }, NOW),
    ).toBe('Moved Chili to dinner tomorrow.')
  })

  it.each([
    ['one missed', '2026-10-12', 'Removed Chili from Monday’s dinner.'],
    ['one to come', '2026-10-16', 'Removed Chili from dinner on Friday.'],
  ])('says which meal a dish came off: %s', (_, date, message) => {
    expect(removedMessage('Chili', { date, slot: 'dinner' }, NOW)).toBe(message)
  })
})

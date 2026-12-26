import { atHomeDetail, atHomeRows, usedInNote } from './at-home'
import type { ListItem } from './types'
import type { PantryItem, PantryState } from '@/schemas/types'

// Something in the pantry, with the key the API gives it
const stored = (id: number, name: string, key: string): PantryItem => ({
  id,
  name,
  key,
  seenOn: '2026-12-01',
})

const pantryOf = (...items: PantryItem[]): PantryState => ({
  items,
  scope: 'household',
})

// A line of the household's list, from a recipe unless it says otherwise.
// Keys are the server's: "Large eggs" and "Eggs" are both "egg".
const line = (
  id: number,
  name: string,
  changes: Partial<ListItem> = {},
): ListItem => ({
  id,
  key: 'egg',
  name,
  amount: '',
  recipes: ['Shakshuka'],
  checked: false,
  custom: false,
  uses: { meals: [], dishes: [] },
  scope: 'household',
  own: false,
  ...changes,
})

// The same on the person's own list, beside the household's
const own = { scope: 'me', own: true } as const

const typed = (id: number, name: string, changes: Partial<ListItem> = {}) =>
  line(id, name, { custom: true, recipes: [], ...changes })

// Typed offline, so it has only its name in lower case as its key until
// it syncs
const typedOffline = (name: string) =>
  typed(-1, name, { key: name.toLowerCase(), adding: true, waiting: true })

const EGGS = stored(1, 'Eggs', 'egg')
const LARGE_EGGS = line(2, 'Large eggs')

describe('components/shopping-list/at-home', () => {
  it.each([
    ['a recipe’s line the pantry has', pantryOf(EGGS), [LARGE_EGGS], true],
    [
      'what was typed, as typing it says it’s wanted',
      pantryOf(EGGS),
      [typed(3, 'Eggs')],
      false,
    ],
    [
      'what’s checked off',
      pantryOf(EGGS),
      [line(2, 'Large eggs', { checked: true })],
      false,
    ],
    [
      'what the pantry hasn’t',
      pantryOf(stored(4, 'Rice', 'rice')),
      [LARGE_EGGS],
      false,
    ],
    [
      'a line the same thing was typed beside',
      pantryOf(EGGS),
      [LARGE_EGGS, typed(3, 'Eggs')],
      false,
    ],
    [
      'a line the same thing was typed on the other list for',
      pantryOf(EGGS),
      [LARGE_EGGS, typed(21, 'Eggs', own)],
      false,
    ],
    [
      'a line with an empty key, which says nothing of what it is',
      pantryOf(stored(5, 'Fresh', '')),
      [line(2, 'Fresh', { key: '' })],
      false,
    ],
    ['anything, without a pantry', undefined, [LARGE_EGGS], false],
    [
      'a line typed offline as the row shows it',
      pantryOf(EGGS),
      [LARGE_EGGS, typedOffline('Large eggs')],
      false,
    ],
    [
      'a line typed offline as the pantry has it',
      pantryOf(EGGS),
      [LARGE_EGGS, typedOffline('Eggs')],
      false,
    ],
    [
      'a line when something else is typed offline',
      pantryOf(EGGS),
      [LARGE_EGGS, typedOffline('Free range eggs')],
      true,
    ],
  ])('says whether it leaves off %s', (_, pantry, items, leftOff) => {
    expect(atHomeRows(pantry, items).length > 0).toBe(leftOff)
  })

  it('makes one row of each thing, A to Z, however many lists need it', () => {
    const rows = atHomeRows(
      pantryOf(EGGS, stored(6, 'Olive oil', 'olive oil')),
      [
        line(2, 'Olive oil', { key: 'olive oil', amount: '2 tbsp' }),
        LARGE_EGGS,
        line(21, 'Olive oil', {
          ...own,
          key: 'olive oil',
          amount: '1 tbsp',
          recipes: ['Pasta e fagioli', 'Shakshuka'],
        }),
      ],
    )

    expect(
      rows.map(({ name, lines, pantryIds }) => [
        name,
        lines.map(({ id }) => id),
        pantryIds,
      ]),
    ).toEqual([
      ['Large eggs', [2], [1]],
      ['Olive oil', [2, 21], [6]],
    ])
    expect(atHomeDetail(rows[1])).toEqual({
      amount: '2 tbsp',
      justYou: true,
      ownAmount: '1 tbsp',
      recipes: 'Shakshuka, Pasta e fagioli',
    })
  })

  it('puts what meals used first, saying which, then the rest, each A to Z', () => {
    const used = (id: number, name: string, title: string): PantryItem => ({
      ...stored(id, name, name.toLowerCase()),
      usedIn: [{ title, day: '2026-12-22' }],
    })
    const rows = atHomeRows(
      pantryOf(
        stored(1, 'Eggs', 'eggs'),
        used(2, 'Onions', 'Pilaf'),
        used(3, 'Butter', 'Shakshuka'),
        stored(4, 'Apples', 'apples'),
      ),
      ['Apples', 'Butter', 'Eggs', 'Onions'].map((name, at) =>
        line(at + 10, name, { key: name.toLowerCase() }),
      ),
    )

    expect(rows.map(row => [row.name, usedInNote(row, '2026-12-26')])).toEqual([
      ['Butter', 'Used in Shakshuka on Tue'],
      ['Onions', 'Used in Pilaf on Tue'],
      ['Apples', ''],
      ['Eggs', ''],
    ])
  })

  it('matches every pantry thing of the key, for Buy it to take each out', () => {
    const [row] = atHomeRows(pantryOf(EGGS, stored(7, 'Egg', 'egg')), [
      LARGE_EGGS,
    ])

    expect(row.pantryIds).toEqual([1, 7])
  })

  it.each([
    [
      'the person’s own beside the household’s, marked as theirs',
      line(21, 'Eggs', { ...own, amount: '3' }),
      { amount: '3', justYou: true, ownAmount: '' },
    ],
    [
      'the person’s own out of a household, as their only list',
      line(21, 'Eggs', { scope: 'me', amount: '3' }),
      { amount: '3', justYou: false, ownAmount: '' },
    ],
  ])('shows a row of only %s', (_, only, shown) => {
    const [row] = atHomeRows(pantryOf(EGGS), [only])

    expect(atHomeDetail(row)).toMatchObject(shown)
  })
})

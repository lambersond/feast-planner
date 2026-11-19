import { withWaiting } from './waiting'
import type { MarkedItem, ShownLists } from './types'
import type { ShoppingListItem } from '@/schemas/types'
import type { OutboxChange } from '@/utils/shopping-list-outbox/types'

const FROM = '2026-11-19'

const line = (
  id: number,
  name: string,
  more: Partial<ShoppingListItem> = {},
): ShoppingListItem => ({
  id,
  key: name.toLowerCase(),
  name,
  amount: '',
  recipes: [],
  checked: false,
  uses: { meals: [], dishes: [] },
  custom: true,
  ...more,
})

const listed = (...items: ShoppingListItem[]) => ({
  list: { firstDay: FROM, lastDay: FROM, meals: 1, items },
  planned: 1,
  changed: false,
})

const LISTS: ShownLists = {
  household: listed(line(1, 'Onions', { custom: false }), line(2, 'Milk')),
  me: listed(line(21, 'Eggs'), line(22, 'Tea', { checked: true })),
}

let nextId: number
const change = (made: object) =>
  ({ id: (nextId += 1), from: FROM, userId: 7, at: 0, ...made }) as OutboxChange

// Each list's lines as they show: name, id, or "new" for one added
// offline, whether it's checked, and what's waiting
function shown(lists: ShownLists) {
  const lines = (scope: 'household' | 'me') =>
    lists[scope]?.list?.items.map(
      ({ name, checked, id, waiting, adding }: MarkedItem) =>
        [
          name,
          id < 0 ? 'new' : id,
          checked && 'checked',
          waiting && 'waiting',
          adding && 'adding',
        ]
          .filter(Boolean)
          .join(' '),
    )
  return { household: lines('household'), me: lines('me') }
}

beforeEach(() => {
  nextId = 0
})

describe('components/shopping-list/waiting', () => {
  it('shows the lists as they are with nothing waiting', () => {
    expect(withWaiting(LISTS, [])).toBe(LISTS)
  })

  it.each([
    [
      'a check on the list it’s on',
      [{ kind: 'check', scope: 'me', itemId: 21, checked: true }],
      {
        household: ['Onions 1', 'Milk 2'],
        me: ['Eggs 21 checked waiting', 'Tea 22 checked'],
      },
    ],
    [
      'a check, then the line back on, as the last one says',
      [
        { kind: 'check', scope: 'household', itemId: 1, checked: true },
        { kind: 'check', scope: 'household', itemId: 1, checked: false },
      ],
      {
        household: ['Onions 1 waiting', 'Milk 2'],
        me: ['Eggs 21', 'Tea 22 checked'],
      },
    ],
    [
      'a line removed',
      [{ kind: 'remove', scope: 'household', itemId: 2 }],
      { household: ['Onions 1'], me: ['Eggs 21', 'Tea 22 checked'] },
    ],
    [
      'what’s added as new lines, tidied as the list keeps them, each once',
      [{ kind: 'add', scope: 'household', names: ['bread.', 'jam', 'Bread'] }],
      {
        household: [
          'Onions 1',
          'Milk 2',
          'Bread new waiting adding',
          'Jam new waiting adding',
        ],
        me: ['Eggs 21', 'Tea 22 checked'],
      },
    ],
    [
      'nothing new for what’s on the list already, though a recipe needs it too',
      [{ kind: 'add', scope: 'household', names: ['milk', 'onions'] }],
      {
        household: ['Onions 1', 'Milk 2', 'Onions new waiting adding'],
        me: ['Eggs 21', 'Tea 22 checked'],
      },
    ],
    [
      'what was added and checked off back on, as it’s needed again',
      [{ kind: 'add', scope: 'me', names: ['tea'] }],
      {
        household: ['Onions 1', 'Milk 2'],
        me: ['Eggs 21', 'Tea 22 waiting'],
      },
    ],
    [
      'nothing of a line gone from the list since',
      [{ kind: 'check', scope: 'me', itemId: 99, checked: true }],
      { household: ['Onions 1', 'Milk 2'], me: ['Eggs 21', 'Tea 22 checked'] },
    ],
  ])('shows %s', (_, made, lines) => {
    expect(
      shown(
        withWaiting(
          LISTS,
          made.map(one => change(one)),
        ),
      ),
    ).toEqual(lines)
  })

  it('gives each line added its own id below zero, the same each time', () => {
    const added = [
      change({ kind: 'add', scope: 'me', names: ['Bread', 'Jam'] }),
      change({ kind: 'add', scope: 'me', names: ['Rice'] }),
    ]

    const ids = () =>
      withWaiting(LISTS, added).me?.list?.items.map(item => item.id)

    expect(ids()).toEqual([21, 22, -21, -22, -41])
    expect(ids()).toEqual(ids())
  })

  it('makes a list for what’s added to a plan without one, as the server does', () => {
    const lists: ShownLists = {
      me: { planned: 0, changed: false },
    }

    const made = withWaiting(lists, [
      change({ kind: 'add', scope: 'me', names: ['Bread'] }),
    ])

    expect(made.me?.list).toMatchObject({ firstDay: FROM, meals: 0 })
    expect(shown(made).me).toEqual(['Bread new waiting adding'])
  })

  it('shows nothing of a change to a list that couldn’t be loaded', () => {
    const lists: ShownLists = { me: LISTS.me, failed: 'household' }

    const made = withWaiting(lists, [
      change({ kind: 'add', scope: 'household', names: ['Bread'] }),
    ])

    expect(made).toEqual(lists)
  })
})

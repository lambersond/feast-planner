import {
  householdListScope,
  isInHousehold,
  listHeading,
  listNotLoaded,
  listParts,
  partItems,
  plansChanged,
  plansToMake,
} from './both-lists'
import type { ListPart, ShownLists } from './types'
import type { ShoppingList, ShoppingListState } from '@/schemas/types'

const NOW = new Date('2026-10-12T09:00:00')
const SMITHS = { displayName: 'The Smiths' }

const listOf = (meals: number, lastDay = '2026-10-14'): ShoppingList => ({
  firstDay: '2026-10-12',
  lastDay,
  meals,
  items: [],
})

// A list with something added to it, and nothing planned
const withMilk: ShoppingList = {
  ...listOf(0, '2026-10-12'),
  items: [
    {
      id: 9,
      key: 'milk',
      name: 'Milk',
      amount: '',
      recipes: [],
      checked: true,
      custom: true,
      uses: { meals: [], dishes: [] },
    },
  ],
}

const stateOf = (
  list?: ShoppingList,
  changes: Partial<ShoppingListState> = {},
): ShoppingListState => ({
  list,
  planned: list?.meals ?? 0,
  changed: false,
  ...changes,
})

const household = (state = stateOf(listOf(3))): ListPart => ({
  scope: 'household',
  own: false,
  state,
})
const own = (state = stateOf(listOf(2))): ListPart => ({
  scope: 'me',
  own: true,
  state,
})
// The person's list when they're in no household
const theirs = (state = stateOf(listOf(2))): ListPart => ({
  scope: 'me',
  own: false,
  state,
})

describe('components/shopping-list/both-lists', () => {
  it.each<[string, ShownLists, boolean, boolean]>([
    ['the household’s list loaded', { household: stateOf() }, false, true],
    ['only their own, out of a household', { me: stateOf() }, true, false],
    [
      'the household’s couldn’t be loaded, in one',
      { me: stateOf(), failed: 'household' },
      true,
      true,
    ],
    [
      'the household’s couldn’t be loaded, in none',
      { me: stateOf(), failed: 'household' },
      false,
      false,
    ],
  ])('is in a household when %s', (_, lists, known, inOne) => {
    expect(isInHousehold(lists, known)).toBe(inOne)
  })

  it.each<[ShownLists, string | undefined]>([
    [{ household: stateOf(), me: stateOf() }, 'household'],
    [{ household: stateOf(), failed: 'me' }, 'household'],
    [{ me: stateOf() }, 'me'],
    [{ me: stateOf(), failed: 'household' }, undefined],
  ])('says what the household’s list came back as', (lists, scope) => {
    expect(householdListScope(lists)).toBe(scope)
  })

  describe('the lists that show', () => {
    const shown = (lists: ShownLists, inHousehold = true) =>
      listParts(lists, inHousehold).map(({ scope, own }) => [scope, own])

    it.each<[string, ShownLists, boolean, (string | boolean)[][]]>([
      [
        'their own, out of a household, even with nothing on it',
        { me: stateOf() },
        false,
        [['me', false]],
      ],
      [
        'the household’s alone, while their own has nothing',
        { household: stateOf(listOf(3)), me: stateOf(listOf(0)) },
        true,
        [['household', false]],
      ],
      [
        'both, once meals are planned for their own',
        { household: stateOf(), me: stateOf(undefined, { planned: 1 }) },
        true,
        [
          ['household', false],
          ['me', true],
        ],
      ],
      [
        'both, while their own has things added, checked or not',
        { household: stateOf(), me: stateOf(withMilk) },
        true,
        [
          ['household', false],
          ['me', true],
        ],
      ],
      [
        'their own, when the household’s couldn’t be loaded',
        { me: stateOf(withMilk), failed: 'household' },
        true,
        [['me', true]],
      ],
    ])('are %s', (_, lists, inHousehold, parts) => {
      expect(shown(lists, inHousehold)).toEqual(parts)
    })

    it('gives each thing the plan whose list it’s on', () => {
      expect(
        partItems([household(stateOf(withMilk)), own(stateOf(withMilk))]).map(
          ({ id, scope, own }) => [id, scope, own],
        ),
      ).toEqual([
        [9, 'household', false],
        [9, 'me', true],
      ])
    })
  })

  it.each<[string, ListPart[], string | undefined, string | undefined]>([
    [
      'the household’s and their own',
      [household(), own(stateOf(listOf(2, '2026-10-17')))],
      'For The Smiths and you',
      '5 meals through Saturday',
    ],
    [
      'the household’s alone',
      [household()],
      'For The Smiths',
      '3 meals through Wednesday',
    ],
    [
      'their own with only things added',
      [household(), own(stateOf(withMilk))],
      'For The Smiths and you',
      '3 meals through Wednesday',
    ],
    [
      'nothing planned',
      [household(stateOf(listOf(0)))],
      'For The Smiths',
      undefined,
    ],
    [
      'their own, out of a household',
      [theirs()],
      undefined,
      'For 2 meals through Wednesday',
    ],
  ])('heads %s', (_, parts, owner, meals) => {
    expect(listHeading(parts, SMITHS, NOW)).toEqual({ owner, meals })
  })

  it('says “For” before the meals while the household’s name isn’t known', () => {
    expect(listHeading([household(), own()], undefined, NOW)).toEqual({
      owner: undefined,
      meals: 'For 5 meals through Wednesday',
    })
  })

  const CHANGED = stateOf(listOf(3), { changed: true })

  it.each<[string, ListPart[], string | undefined]>([
    ['neither', [household(), own()], undefined],
    [
      'the household’s',
      [household(CHANGED), own()],
      'The household’s meal plan has changed',
    ],
    [
      'their own',
      [household(), own(CHANGED)],
      'Your own meal plan has changed',
    ],
    [
      'both',
      [household(CHANGED), own(CHANGED)],
      'The household’s meal plan and your own have changed',
    ],
    ['theirs, out of a household', [theirs(CHANGED)], 'Your meal plan has'],
  ])('says when %s changed', (_, parts, said) => {
    const note = plansChanged(parts)

    if (said) expect(note).toMatch(new RegExp(`^${said}`))
    else expect(note).toBeUndefined()
  })

  it('makes again each list that changed or has meals planned', () => {
    const onlyAdded = stateOf(withMilk)

    expect(plansToMake([household(), own()])).toEqual(['household', 'me'])
    expect(plansToMake([household(onlyAdded), own()])).toEqual(['me'])
    expect(
      plansToMake([household(stateOf(withMilk, { changed: true })), own()]),
    ).toEqual(['household', 'me'])
    expect(plansToMake([theirs()])).toEqual(['me'])
  })

  it.each<[ShownLists, boolean, string | undefined]>([
    [{ household: stateOf(), me: stateOf() }, true, undefined],
    [{ household: stateOf(), failed: 'me' }, true, 'Your own list'],
    [{ me: stateOf(), failed: 'household' }, true, 'The household’s list'],
    // Out of a household, their own is all there is
    [{ me: stateOf(), failed: 'household' }, false, undefined],
  ])('says which list couldn’t be loaded', (lists, inHousehold, said) => {
    const note = listNotLoaded(lists, inHousehold)

    if (said)
      expect(note).toBe(`${said} couldn’t be loaded. Refresh to try again.`)
    else expect(note).toBeUndefined()
  })
})

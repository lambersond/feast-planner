import {
  atHomeNotes,
  panelNotes,
  pantryStatus,
  pantryWeight,
  weighByPantry,
} from './pantry'
import type { PantryStatus, PantryStrength } from '../types'
import type { Suggestion } from '@/components/pantry-suggestions/types'
import type { RecipeSummary } from '@/schemas/types'

const recipe = (id: number, title: string): RecipeSummary => ({
  id,
  authorId: 1,
  title,
  tags: [],
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  prepTime: 0,
  cookTime: 0,
  totalTime: 30,
})

// A recipe counted against the pantry as using so many things that aren't
// always here, with so many staples, and missing so many
const counted = (
  { id, title }: RecipeSummary,
  { used = 1, staples = 0, missing = 0 },
): Suggestion => ({
  recipe: recipe(id, title),
  needed: used + staples + missing,
  atHome: used + staples,
  used,
  missing: Array.from({ length: missing }, (_, index) => ({
    match: `thing ${index}`,
    name: `Thing ${index}`,
    canAdd: true,
  })),
  soon: [],
  past: [],
  swapped: [],
})

const SOUP = recipe(1, 'Tomato Soup')
const CHILI = recipe(2, 'Chili')
const TOAST = recipe(3, 'Toast')
// Left out by the tags
const STEW = recipe(4, 'Stew')

// The soup has everything at home; the chili uses one thing at home and
// misses 3; the toast uses only staples; the stew has everything at home
const SOUP_COUNTED = counted(SOUP, { staples: 1 })
const COUNTED = [
  SOUP_COUNTED,
  counted(CHILI, { missing: 3 }),
  counted(TOAST, { used: 0, staples: 2 }),
  counted(STEW, {}),
]

describe('components/plan-meals/utils/pantry', () => {
  it.each<[string, Parameters<typeof pantryStatus>, PantryStatus]>([
    [
      'nothing to count, whatever the stop',
      ['some', 'ready', false, false, 'idle'],
      'empty',
    ],
    [
      'nothing to count, at Not at all',
      ['not-at-all', 'ready', false, false, 'idle'],
      'empty',
    ],
    [
      'Not at all, whatever else',
      ['not-at-all', 'error', true, true, 'error'],
      'off',
    ],
    [
      'Not at all, while the pantry loads offline',
      ['not-at-all', 'loading', true, false, 'idle'],
      'off',
    ],
    [
      'the pantry loading',
      ['some', 'loading', false, false, 'idle'],
      'checking',
    ],
    [
      'the pantry loading, offline',
      ['a-lot', 'loading', true, false, 'idle'],
      'unchecked',
    ],
    [
      'the pantry failed',
      ['a-little', 'error', false, false, 'idle'],
      'unchecked',
    ],
    [
      'the needs loading',
      ['some', 'ready', false, true, 'loading'],
      'checking',
    ],
    ['the needs failed', ['some', 'ready', false, true, 'error'], 'unchecked'],
    [
      'the needs waiting for a connection',
      ['some', 'ready', true, true, 'offline'],
      'unchecked',
    ],
    ['the needs loaded', ['some', 'ready', true, true, 'ready'], 'ready'],
  ])('says where counting is with %s', (_case, given, status) => {
    expect(pantryStatus(...given)).toBe(status)
  })

  it.each<[string, PantryStrength, Suggestion | undefined, number]>([
    ['evenly at Not at all', 'not-at-all', SOUP_COUNTED, 1],
    ['evenly for a recipe not counted', 'a-lot', undefined, 1],
    [
      'evenly for one using only staples',
      'a-lot',
      counted(TOAST, { used: 0, staples: 2 }),
      1,
    ],
    [
      'evenly for one needing nothing',
      'a-lot',
      { ...SOUP_COUNTED, needed: 0 },
      1,
    ],
    ['twice, with everything at home, a little', 'a-little', SOUP_COUNTED, 2],
    ['4 times, with everything at home, some', 'some', SOUP_COUNTED, 4],
    ['10 times, with everything at home, a lot', 'a-lot', SOUP_COUNTED, 10],
    ['by the share at home', 'some', counted(CHILI, { missing: 1 }), 2.5],
    ['no more than all at home', 'some', { ...SOUP_COUNTED, atHome: 5 }, 4],
  ])('weighs %s', (_case, stop, suggestion, weight) => {
    expect(pantryWeight(stop, suggestion)).toBe(weight)
  })

  it('weighs each recipe by its own count, and one not counted evenly', () => {
    const weigh = weighByPantry('some', COUNTED)

    expect(
      [SOUP, CHILI, TOAST, recipe(9, 'Pie')].map(each => weigh(each)),
    ).toEqual([4, 1.75, 1, 1])
  })

  it('says what the pantry has of each recipe using something at home, the tags aside', () => {
    const notes = atHomeNotes(COUNTED, '2026-10-10')

    expect([...notes.keys()]).toEqual([SOUP.id, CHILI.id, STEW.id])
    expect(notes.get(CHILI.id)).toBe(
      '1 of 4 at home · Missing thing 0, thing 1 and thing 2',
    )
  })

  describe('panelNotes', () => {
    const SERVING = 'Things for serving and water aren’t counted.'

    // No recipe is left out at any stop, so no note says one is
    it.each<[string, PantryStatus, boolean, string[]]>([
      ['only what’s never counted, once counted', 'ready', false, [SERVING]],
      [
        'that the oldest recipes weren’t checked, last',
        'ready',
        true,
        [SERVING, 'Your oldest recipes weren’t checked.'],
      ],
      [
        'only that the pantry couldn’t be checked',
        'unchecked',
        true,
        ['Your pantry couldn’t be checked, so picks aren’t sorted by it.'],
      ],
      ['nothing while checking', 'checking', false, []],
      ['nothing at Not at all', 'off', false, []],
    ])('says %s', (_case, status, partial, notes) => {
      expect(panelNotes(status, partial)).toEqual(notes)
    })
  })
})

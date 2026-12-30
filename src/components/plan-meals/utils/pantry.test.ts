import {
  canPickRest,
  candidatesFor,
  notesByRecipe,
  pantryStatus,
  quietNotes,
} from './pantry'
import type { PantryFilter, PantryFilterStatus, PickedMeal } from '../types'
import type { Suggestion } from '@/components/pantry-suggestions/types'
import type { RecipeNeeds, RecipeSummary } from '@/schemas/types'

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
  // A copy, as the library's own recipe is what's picked from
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
const GAZPACHO = recipe(3, 'Gazpacho')
const TOAST = recipe(4, 'Toast')
// Left out by the tags
const STEW = recipe(5, 'Stew')
const PIE = recipe(6, 'Spinach Pie')

// The recipes the tags match, in the library's order
const MATCHES = [SOUP, CHILI, GAZPACHO, TOAST]

// The soup has everything at home; the chili misses 2 things; the gazpacho
// uses tomatoes but misses 5; the toast uses only staples. Of those the
// tags leave out, the stew has everything at home, and the pie misses 5
const COUNTED = [
  counted(SOUP, { staples: 1 }),
  counted(CHILI, { missing: 2 }),
  counted(GAZPACHO, { missing: 5 }),
  counted(TOAST, { used: 0, staples: 2 }),
  counted(STEW, {}),
  counted(PIE, { missing: 5 }),
]

describe('components/plan-meals/utils/pantry', () => {
  it.each<[string, Parameters<typeof pantryStatus>, PantryFilterStatus]>([
    [
      'any recipe, whatever else',
      [false, 'error', true, false, 'error'],
      'off',
    ],
    ['the pantry loading', [true, 'loading', false, false, 'idle'], 'checking'],
    [
      'the pantry loading, offline',
      [true, 'loading', true, false, 'idle'],
      'offline',
    ],
    ['the pantry failed', [true, 'error', false, false, 'idle'], 'not-loaded'],
    [
      'the pantry failed, offline',
      [true, 'error', true, false, 'idle'],
      'offline',
    ],
    ['only what’s always here', [true, 'ready', false, false, 'idle'], 'empty'],
    ['the needs loading', [true, 'ready', false, true, 'loading'], 'checking'],
    ['the needs failed', [true, 'ready', false, true, 'error'], 'not-checked'],
    [
      'the needs waiting for a connection',
      [true, 'ready', true, true, 'offline'],
      'offline',
    ],
    ['the needs loaded', [true, 'ready', true, true, 'ready'], 'ready'],
  ])('says where counting is with %s', (_case, given, status) => {
    expect(pantryStatus(...given)).toBe(status)
  })

  it.each<[string, PantryFilter, Suggestion[] | undefined, RecipeSummary[]]>([
    ['every match with any recipe', 'any', undefined, MATCHES],
    ['none before they’re counted', 'all-at-home', undefined, []],
    [
      'those using something at home, however much they miss',
      'some-at-home',
      COUNTED,
      [SOUP, CHILI, GAZPACHO],
    ],
    ['those missing up to 3 things', 'few-missing', COUNTED, [SOUP, CHILI]],
    ['those with everything at home', 'all-at-home', COUNTED, [SOUP]],
  ])(
    'picks from %s, never one the tags left out',
    (_case, filter, given, candidates) => {
      const picked = candidatesFor(MATCHES, filter, given)

      expect(picked).toEqual(candidates)
      // The library's own recipes, so a pick is found among them
      expect(picked.every(recipe => MATCHES.includes(recipe))).toBe(true)
    },
  )

  it('says what the pantry has of each recipe the choice keeps, the tags aside', () => {
    const notes = notesByRecipe('few-missing', COUNTED, '2026-10-10')

    expect([...notes.keys()].toSorted((a, b) => a - b)).toEqual([
      SOUP.id,
      CHILI.id,
      STEW.id,
    ])
    expect(notes.get(CHILI.id)).toBe(
      '1 of 3 at home · Missing thing 0 and thing 1',
    )
  })

  describe('canPickRest', () => {
    const picked = (...recipes: RecipeSummary[]): PickedMeal[] =>
      recipes.map(recipe => ({ recipe, date: '2026-10-10', slot: 'dinner' }))

    it.each<[string, PantryFilterStatus, PickedMeal[], boolean]>([
      ['once counted, with matches not picked', 'ready', picked(SOUP), true],
      ['before the pantry’s counted', 'checking', picked(SOUP), false],
      ['with no picks to keep', 'ready', [], false],
      ['with every match picked', 'ready', picked(...MATCHES), false],
    ])(
      'says whether the picks that ran out can be topped up %s',
      (_case, status, picks, can) => {
        expect(canPickRest(status, true, picks, MATCHES)).toBe(can)
      },
    )
  })

  describe('quietNotes', () => {
    const SERVING = 'Things for serving and water aren’t counted.'
    const NEEDS: RecipeNeeds['recipes'] = COUNTED.map(({ recipe }) => ({
      recipeId: recipe.id,
      listed: true,
      needs: [{ match: 'tomato', name: 'Tomato', canAdd: true }],
    }))
    it.each<[string, PantryFilter, boolean, string[]]>([
      [
        'how many matches need too many things, when missing a few is the choice',
        'few-missing',
        false,
        ['1 more recipe needs more than 3 things.', SERVING],
      ],
      [
        'nothing of those needing too many, which are picked from',
        'some-at-home',
        false,
        [SERVING],
      ],
      [
        'nothing of those needing too many, which aren’t the only ones left out',
        'all-at-home',
        false,
        [SERVING],
      ],
      [
        'that the oldest recipes weren’t checked, last',
        'all-at-home',
        true,
        [SERVING, 'Your oldest recipes weren’t checked.'],
      ],
    ])('says %s', (_case, filter, partial, notes) => {
      expect(quietNotes(filter, NEEDS, COUNTED, MATCHES, partial)).toEqual(
        notes,
      )
    })
  })
})

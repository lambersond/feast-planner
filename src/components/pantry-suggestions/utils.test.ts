import {
  atHomePhrase,
  countRecipes,
  needsTooMany,
  suggestionsFrom,
} from './utils'
import type { Suggestion } from './types'
import type { PantryItem, RecipeNeed, RecipeSummary } from '@/schemas/types'

// Monday, December 28, 2026
const TODAY = '2026-12-28'

let lastId = 0

const recipe = (title: string): RecipeSummary => {
  lastId += 1
  return {
    id: lastId,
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
  }
}

const need = (match: string): RecipeNeed => ({
  match,
  name: match[0].toUpperCase() + match.slice(1),
  canAdd: true,
})

// Something in the pantry, as the API gives it, with its match
const thing = (
  name: string,
  match: string,
  more: Partial<PantryItem> = {},
): PantryItem => {
  lastId += 1
  return { id: lastId, name, key: match, match, seenOn: TODAY, ...more }
}

// One recipe that needs these matches, counted against `items`
function countOne(matches: string[], items: PantryItem[]) {
  const pilaf = recipe('Pilaf')
  const [counted] = countRecipes(
    [
      {
        recipeId: pilaf.id,
        listed: true,
        needs: matches.map(match => need(match)),
      },
    ],
    [pilaf],
    items,
    TODAY,
  )
  return counted
}

// A recipe counted as missing and using so many things, using what
// expires `soon` and what expired `past`, when given
const counted = (
  title: string,
  {
    missing = 0,
    used = 1,
    soon,
    past,
  }: { missing?: number; used?: number; soon?: string; past?: string } = {},
): Suggestion => ({
  recipe: recipe(title),
  needed: used + missing,
  atHome: used,
  used,
  missing: Array.from({ length: missing }, (_, index) =>
    need(`thing ${index}`),
  ),
  soon: soon ? [{ name: 'Spinach', expiresOn: soon }] : [],
  past: past ? [{ name: 'Feta', expiresOn: past }] : [],
})

describe('components/pantry-suggestions/utils', () => {
  describe('countRecipes', () => {
    it('counts what a recipe needs that the pantry has, things always here included, and says what’s missing', () => {
      const counted = countOne(
        ['rice', 'salt', 'lemon juice'],
        [thing('Rice', 'rice'), thing('Salt', 'salt', { always: true })],
      )

      expect(counted).toMatchObject({
        recipe: { title: 'Pilaf' },
        needed: 3,
        atHome: 2,
        used: 1,
        missing: [need('lemon juice')],
        soon: [],
        past: [],
      })
    })

    it('pairs by match, or by key on a copy saved before matches came', () => {
      const saved = { ...thing('Rice', 'rice'), match: undefined }

      expect(countOne(['rice'], [saved]).atHome).toBe(1)
    })

    it('leaves out a recipe the library hasn’t, as one deleted since', () => {
      expect(
        countRecipes(
          [{ recipeId: 999, listed: true, needs: [need('rice')] }],
          [recipe('Pilaf')],
          [thing('Rice', 'rice')],
          TODAY,
        ),
      ).toEqual([])
    })

    it.each([
      ['today', 'soon', '2026-12-28', false],
      ['3 days out', 'soon', '2026-12-31', false],
      ['yesterday', 'past', '2026-12-27', false],
      ['yesterday, though always here,', 'past', '2026-12-27', true],
    ] as const)(
      'says what expires %s is %s, by the pantry’s name, and still at home',
      (_case, state, expiresOn, always) => {
        const counted = countOne(
          ['spinach'],
          [thing('Spinach', 'spinach', { expiresOn, always })],
        )

        expect(counted).toMatchObject({ atHome: 1, used: always ? 0 : 1 })
        expect(counted[state]).toEqual([{ name: 'Spinach', expiresOn }])
      },
    )

    it.each([
      ['what expires 4 days out', { expiresOn: '2027-01-01' }],
      ['what’s always here', { always: true, expiresOn: '2026-12-29' }],
    ])('says nothing of the date of %s', (_case, more) => {
      const counted = countOne(['spinach'], [thing('Spinach', 'spinach', more)])

      expect(counted).toMatchObject({ atHome: 1, soon: [], past: [] })
    })

    it.each([
      [
        'is always here when either is',
        [
          thing('Salt', 'salt', { always: true }),
          thing('Kosher salt', 'salt', { expiresOn: '2026-12-29' }),
        ],
        { used: 0, soon: [] },
      ],
      [
        'goes by the date of the first to expire',
        [
          thing('Feta', 'feta', { expiresOn: '2026-12-31' }),
          thing('Crumbled feta', 'feta', { expiresOn: '2026-12-27' }),
        ],
        {
          used: 1,
          soon: [],
          past: [{ name: 'Crumbled feta', expiresOn: '2026-12-27' }],
        },
      ],
    ])('with two things of one match, %s', (_case, items, counted) => {
      expect(countOne([items[0].match ?? ''], items)).toMatchObject({
        atHome: 1,
        ...counted,
      })
    })
  })

  describe('suggestionsFrom and needsTooMany', () => {
    // The pantry: rice, and staples always here
    const PANTRY = [
      thing('Rice', 'rice'),
      thing('Salt', 'salt', { always: true }),
      thing('Butter', 'butter', { always: true }),
    ]

    it.each([
      ['uses something not always here', ['rice', 'salt'], true, false],
      ['uses only staples', ['salt', 'butter'], false, false],
      ['is missing 3 things', ['rice', 'cumin', 'mint', 'lime'], true, false],
      [
        'is missing 4 things',
        ['rice', 'cumin', 'mint', 'lime', 'feta'],
        false,
        true,
      ],
      [
        'uses only staples and is missing 4 things',
        ['salt', 'cumin', 'mint', 'lime', 'feta'],
        false,
        false,
      ],
      ['uses nothing at home', ['cumin'], false, false],
      ['needs nothing counted', [], false, false],
    ])(
      'suggests a recipe that %s: %p, or says it needs too many: %p',
      (_case, matches, suggested, tooMany) => {
        const pilaf = countOne(matches, PANTRY)
        expect(suggestionsFrom([pilaf])).toHaveLength(suggested ? 1 : 0)
        expect(needsTooMany(pilaf)).toBe(tooMany)
      },
    )

    it.each([
      [
        'everything at home before what’s missing something',
        counted('Zucchini bake'),
        counted('Apple pie', { missing: 1, soon: TODAY }),
      ],
      [
        'what uses nothing past its date before what does',
        counted('Zucchini bake', { missing: 3 }),
        counted('Apple pie', { missing: 1, soon: TODAY, past: '2026-12-27' }),
      ],
      [
        'what uses what expires sooner first',
        counted('Zucchini bake', { missing: 3, soon: '2026-12-29' }),
        counted('Apple pie', { missing: 1, soon: '2026-12-30' }),
      ],
      [
        'what uses something soon to expire before what doesn’t',
        counted('Zucchini bake', { missing: 3, soon: '2026-12-31' }),
        counted('Apple pie', { missing: 1 }),
      ],
      [
        'what’s missing fewer first',
        counted('Zucchini bake', { missing: 1 }),
        counted('Apple pie', { missing: 2, used: 5 }),
      ],
      [
        'what uses more first',
        counted('Zucchini bake', { used: 3 }),
        counted('Apple pie', { used: 2 }),
      ],
      [
        'A to Z, whatever the case',
        counted('apple pie'),
        counted('Banana bread'),
      ],
    ])('puts %s', (_case, first, second) => {
      expect(
        suggestionsFrom([second, first]).map(({ recipe }) => recipe.title),
      ).toEqual([first.recipe.title, second.recipe.title])
    })
  })

  it.each([
    ['All 6 at home', 6, 6, 0],
    ['7 of 9 at home', 9, 7, 2],
    // The one thing it needs, which "All 1" would say oddly
    ['1 of 1 at home', 1, 1, 0],
  ])(
    'says how much is at home as "%s" for %i needed, %i at home and %i missing',
    (said, needed, atHome, missing) => {
      expect(
        atHomePhrase({
          needed,
          atHome,
          missing: Array.from({ length: missing }, (_, index) =>
            need(`thing ${index}`),
          ),
        }),
      ).toBe(said)
    },
  )
})

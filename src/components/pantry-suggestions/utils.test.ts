import {
  atHomePhrase,
  countRecipes,
  needsTooMany,
  notIncludedNotes,
  pantryNote,
  suggestionsFrom,
} from './utils'
import type { Suggestion } from './types'
import type {
  PantryItem,
  RecipeNeed,
  RecipeNeeds,
  RecipeSummary,
} from '@/schemas/types'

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

// Something a recipe needs, by its match, and the matches of its swaps
const need = (match: string, ...swaps: string[]): RecipeNeed => ({
  match,
  name: match[0].toUpperCase() + match.slice(1),
  canAdd: true,
  ...(swaps.length > 0 ? { swaps } : {}),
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

// One recipe that needs these, counted against `items`
function countNeeds(needs: RecipeNeed[], items: PantryItem[]) {
  const pilaf = recipe('Pilaf')
  const [counted] = countRecipes(
    [{ recipeId: pilaf.id, listed: true, needs }],
    [pilaf],
    items,
    TODAY,
  )
  return counted
}

// One recipe that needs these matches, counted against `items`
const countOne = (matches: string[], items: PantryItem[]) =>
  countNeeds(
    matches.map(match => need(match)),
    items,
  )

// What a recipe uses in place of what it needs
const TURKEY = { insteadOf: 'Ground beef', using: 'Ground turkey' }
const MARGARINE = { insteadOf: 'Butter', using: 'Margarine' }

// A recipe counted as missing and using so many things, using what
// expires `soon` and what expired `past`, when given, and with a `swap`
const counted = (
  title: string,
  {
    missing = 0,
    used = 1,
    soon,
    past,
    swap = false,
  }: {
    missing?: number
    used?: number
    soon?: string
    past?: string
    swap?: boolean
  } = {},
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
  swapped: swap ? [TURKEY] : [],
})

// What the recipe with this id needs, as the API gives it: no ingredient
// lines, lines with nothing counted, as garnish, or something counted
const unlisted = (recipeId: number) => ({
  recipeId,
  listed: false,
  needs: [],
})
const uncounted = (recipeId: number) => ({
  recipeId,
  listed: true,
  needs: [],
})
const counts = (recipeId: number) => ({
  recipeId,
  listed: true,
  needs: [need('rice')],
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

    it.each<[string, PantryItem[], Partial<Suggestion>]>([
      [
        'counts its own match before a swap, saying nothing of swaps',
        [
          thing('Ground turkey', 'ground turkey'),
          thing('Ground beef', 'ground beef'),
        ],
        { atHome: 1, used: 1, swapped: [] },
      ],
      [
        'counts the first of its swaps the pantry has, in their order, saying what it’s for by the need’s name and what it uses by the pantry’s',
        [
          thing('Ground chicken', 'ground chicken'),
          thing('Lean ground turkey', 'ground turkey'),
        ],
        {
          atHome: 1,
          used: 1,
          missing: [],
          swapped: [{ insteadOf: 'Ground beef', using: 'Lean ground turkey' }],
        },
      ],
      [
        'counts a swap that’s always here as at home, but not as used',
        [thing('Ground turkey', 'ground turkey', { always: true })],
        { atHome: 1, used: 0, swapped: [TURKEY] },
      ],
      [
        'says a swap soon to expire is soon, by the first of it to expire',
        [
          thing('Ground turkey', 'ground turkey'),
          thing('Turkey mince', 'ground turkey', { expiresOn: '2026-12-29' }),
        ],
        {
          soon: [{ name: 'Turkey mince', expiresOn: '2026-12-29' }],
          swapped: [{ insteadOf: 'Ground beef', using: 'Turkey mince' }],
        },
      ],
    ])('for a need with swaps, %s', (_case, items, counted) => {
      const beef = need('ground beef', 'ground turkey', 'ground chicken')

      expect(countNeeds([beef], items)).toMatchObject(counted)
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
        'made as written before made with a swap',
        counted('Zucchini bake'),
        counted('Apple pie', { swap: true }),
      ],
      [
        'what’s missing fewer first, though it uses a swap',
        counted('Zucchini bake', { missing: 1, swap: true }),
        counted('Apple pie', { missing: 3 }),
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

  describe('pantryNote', () => {
    // A recipe with all 6 things it needs at home, as each row changes it
    const omelette: Suggestion = {
      recipe: recipe('Spinach and Feta Omelette'),
      needed: 6,
      atHome: 6,
      used: 3,
      missing: [],
      soon: [],
      past: [],
      swapped: [],
    }

    it.each<[string, Partial<Suggestion>, string]>([
      [
        'what’s missing, A to Z, as the list names it',
        {
          needed: 9,
          atHome: 7,
          missing: [need('lemon juice'), need('dried oregano')],
        },
        '7 of 9 at home · Missing dried oregano and lemon juice',
      ],
      [
        'how many things are missing, past 3',
        {
          atHome: 1,
          used: 1,
          missing: ['cucumber', 'garlic', 'olive oil', 'pepper', 'vinegar'].map(
            match => need(match),
          ),
        },
        '1 of 6 at home · Missing 5 things',
      ],
      [
        'one thing past its date, as the pantry names it',
        { past: [{ name: 'Spinach', expiresOn: '2026-12-27' }] },
        'All 6 at home · Spinach expired yesterday',
      ],
      [
        'several past their date on one day',
        {
          past: [
            { name: 'Spinach', expiresOn: '2026-12-24' },
            { name: 'Feta', expiresOn: '2026-12-24' },
          ],
        },
        'All 6 at home · Spinach and feta expired on Dec 24',
      ],
      [
        'several past their date on different days, with what’s missing',
        {
          needed: 11,
          atHome: 8,
          missing: [
            need('smoked paprika'),
            need('ground cumin'),
            need('red bell pepper'),
          ],
          past: [
            { name: 'Spinach', expiresOn: '2026-12-27' },
            { name: 'Feta', expiresOn: '2026-12-26' },
          ],
        },
        '8 of 11 at home · Missing ground cumin, red bell pepper and smoked paprika · Spinach and feta are past their date',
      ],
      [
        'what it uses in place of what it needs, by the pantry’s name and the list’s',
        { swapped: [TURKEY] },
        'All 6 at home · Using ground turkey for ground beef',
      ],
      [
        'two swaps',
        { swapped: [TURKEY, MARGARINE] },
        'All 6 at home · Using ground turkey for ground beef and margarine for butter',
      ],
      [
        'three swaps, before what’s missing and what’s past its date',
        {
          needed: 9,
          atHome: 7,
          swapped: [
            TURKEY,
            MARGARINE,
            { insteadOf: 'Sour cream', using: 'Plain yogurt' },
          ],
          missing: [need('lemon juice'), need('dried oregano')],
          past: [{ name: 'Ground turkey', expiresOn: '2026-12-27' }],
        },
        '7 of 9 at home · Using ground turkey for ground beef, margarine for butter, and plain yogurt for sour cream · Missing dried oregano and lemon juice · Ground turkey expired yesterday',
      ],
    ])('says %s', (_case, changes, said) => {
      expect(pantryNote({ ...omelette, ...changes }, TODAY)).toBe(said)
    })
  })

  describe('notIncludedNotes', () => {
    const SERVING = 'Things for serving and water aren’t counted.'

    it.each<[string, RecipeNeeds['recipes'], number[], number, string[]]>([
      [
        'one of each, leaving out recipes not given',
        [unlisted(1), uncounted(2), counts(3), unlisted(4), uncounted(5)],
        [1, 2, 3],
        1,
        [
          '1 more recipe needs more than 3 things.',
          '1 recipe doesn’t list ingredients, so it’s not included.',
          '1 recipe has nothing to count, so it’s not included.',
          SERVING,
        ],
      ],
      [
        'two of each',
        [unlisted(1), unlisted(2), uncounted(3), uncounted(4)],
        [1, 2, 3, 4],
        2,
        [
          '2 more recipes need more than 3 things.',
          '2 recipes don’t list ingredients, so they’re not included.',
          '2 recipes have nothing to count, so they’re not included.',
          SERVING,
        ],
      ],
      ['nothing left out', [counts(1), unlisted(2)], [1], 0, [SERVING]],
    ])(
      'says what isn’t counted, with %s',
      (_case, needs, ids, tooMany, notes) => {
        expect(notIncludedNotes(needs, new Set(ids), tooMany)).toEqual(notes)
      },
    )
  })
})

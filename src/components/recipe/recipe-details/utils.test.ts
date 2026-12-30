import { YOUR_SWAPS } from './constants'
import {
  factsOf,
  goneLine,
  goneOnSave,
  orPhrase,
  pantrySentence,
  printedAddressOf,
  swapsIntro,
  swapsToSave,
  valuesOf,
  yourSwapLine,
} from './utils'
import type { RecipeDetail } from '@/schemas/types'

const RECIPE: RecipeDetail = {
  id: 7,
  authorId: 1,
  title: 'Cornbread',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 0,
  calories: 0,
  tags: [],
  ingredients: [],
  steps: [],
  public: false,
}

describe('components/recipe/recipe-details/utils', () => {
  describe('factsOf', () => {
    it('leaves out every fact a recipe doesn’t give', () => {
      expect(factsOf(RECIPE)).toEqual([])
    })

    it('gives only the facts it has, with a total from prep and cook', () => {
      expect(factsOf({ ...RECIPE, prepTime: 15, cookTime: 75 })).toEqual([
        ['Prep', '15 min'],
        ['Cook', '1 hr 15 min'],
        ['Total', '1 hr 30 min'],
      ])
    })
  })

  describe('orPhrase', () => {
    it.each([
      ['nothing for a line without swaps', undefined, ''],
      // Several, each after "or", show on the page (ingredients.test.tsx)
      ['one swap after “or”', ['ground turkey'], 'or ground turkey'],
    ])('says %s', (_, swaps, said) => {
      expect(orPhrase(swaps)).toBe(said)
    })
  })

  describe('your swaps', () => {
    const NEEDS = [
      { match: 'ground beef', name: 'Ground beef', use: 'Ground turkey' },
      { match: 'onion', name: 'Onion' },
      { match: 'black pepper', name: 'Black pepper' },
    ]
    const BEANS = { name: 'Black beans', use: 'Pinto beans' }
    const BUTTER = { name: 'Butter', use: 'Margarine' }
    // A view of the needs, whose swaps they are, and those gone
    const view = (household: boolean, needs = NEEDS, gone = [BEANS]) => ({
      household,
      needs,
      byLine: [],
      gone,
    })
    const NOTHING_KEPT = [{ match: 'onion', name: 'Onion' }]

    it.each<[string, () => unknown, unknown]>([
      [
        'swaps to keep, trimmed, in the recipe’s order, without empty boxes',
        () =>
          swapsToSave(NEEDS, {
            'black pepper': '  white pepper ',
            onion: ' '.repeat(3),
            'ground beef': 'Ground turkey',
          }),
        [
          { insteadOf: 'ground beef', use: 'Ground turkey' },
          { insteadOf: 'black pepper', use: 'white pepper' },
        ],
      ],
      ['none when every box is empty', () => swapsToSave(NEEDS, {}), []],
      [
        'each box what’s kept for its need, else nothing',
        () => valuesOf(NEEDS),
        { 'ground beef': 'Ground turkey', onion: '', 'black pepper': '' },
      ],
      [
        'the intro and button for a person with nothing kept',
        () => swapsIntro(view(false, NOTHING_KEPT, [])),
        { intro: YOUR_SWAPS.none.own, button: YOUR_SWAPS.add },
      ],
      [
        'the intro and button for a household with nothing kept',
        () => swapsIntro(view(true, NOTHING_KEPT, [])),
        { intro: YOUR_SWAPS.none.household, button: YOUR_SWAPS.add },
      ],
      [
        'the intro and button for a person with a swap kept',
        () => swapsIntro(view(false, NEEDS, [])),
        { intro: YOUR_SWAPS.some.own, button: YOUR_SWAPS.change },
      ],
      [
        'the intro and button for a household whose only swap is gone',
        () => swapsIntro(view(true, NOTHING_KEPT)),
        { intro: YOUR_SWAPS.some.household, button: YOUR_SWAPS.change },
      ],
      [
        'no pantry sentence before the library has loaded',
        () => pantrySentence(false, true),
        undefined,
      ],
      [
        'that the pantry counts swaps on a recipe in the library',
        () => pantrySentence(true, true),
        YOUR_SWAPS.counted,
      ],
      [
        'that the pantry doesn’t count them on one outside it',
        () => pantrySentence(true, false),
        YOUR_SWAPS.notCounted,
      ],
      [
        'a swap under its line',
        () => yourSwapLine({ use: 'Ground chicken' }),
        'Your swap: Ground chicken',
      ],
      [
        'a swap naming its need, on a line that gives two',
        () => yourSwapLine({ use: 'White pepper', for: 'Black pepper' }),
        'Your swap: White pepper for black pepper',
      ],
      ['nothing gone, when none is', () => goneLine([]), ''],
      [
        'a swap gone, by its need’s name when kept',
        () => goneLine([BEANS]),
        'Your swap for black beans isn’t in this recipe now.',
      ],
      [
        'how many swaps are gone',
        () => goneLine([BEANS, BUTTER]),
        '2 of your swaps aren’t in this recipe now.',
      ],
      [
        'the swap that saving removes',
        () => goneOnSave([BEANS]),
        'Not in this recipe now: Pinto beans for black beans. Saving removes it.',
      ],
      [
        'each swap that saving removes',
        () => goneOnSave([BEANS, BUTTER]),
        'Not in this recipe now: Pinto beans for black beans and margarine for butter. Saving removes them.',
      ],
    ])('gives %s', (_case, said, expected) => {
      expect(said()).toEqual(expected)
    })
  })

  describe('printedAddressOf', () => {
    it('gives the recipe’s page without the scheme, as paper has it', () => {
      expect(printedAddressOf(RECIPE)).toBe('www.feastplanner.app/recipes/7')
    })
  })
})

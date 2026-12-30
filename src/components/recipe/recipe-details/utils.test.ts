import { SWAP_IDEAS, YOUR_SWAPS } from './constants'
import {
  asKept,
  factsOf,
  goneLine,
  goneOnSave,
  ideaLines,
  ideaNotes,
  ideasAbout,
  keepLabel,
  keepNote,
  keepState,
  orPhrase,
  pantrySentence,
  printedAddressOf,
  swapsIntro,
  swapsToSave,
  valuesOf,
  withKept,
  yourSwapLine,
} from './utils'
import type { RecipeDetail, SwapIdea } from '@/schemas/types'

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

  describe('swap ideas', () => {
    const NEEDS = [
      { match: 'ground beef', name: 'Ground beef' },
      { match: 'sour cream', name: 'Sour cream', use: 'Light sour cream' },
      { match: 'chicken broth', name: 'Chicken broth' },
    ]
    // An idea for a line, kept for the need `insteadOf`, if any
    const idea = (use: string, insteadOf?: string): SwapIdea => ({
      line: 0,
      use,
      insteadOf,
    })
    const BROTH: SwapIdea = {
      line: 2,
      use: 'Low-sodium chicken broth',
      countsAs: 'chicken broth',
    }
    const GONE = [{ name: 'Black beans', use: 'Ground turkey' }]

    it.each<[string, () => unknown, unknown]>([
      [
        'the kitchen’s swaps with an idea added for a need with none, in the recipe’s order',
        () => withKept(NEEDS, 'ground beef', 'Ground turkey'),
        [
          { insteadOf: 'ground beef', use: 'Ground turkey' },
          { insteadOf: 'sour cream', use: 'Light sour cream' },
        ],
      ],
      [
        'the kitchen’s swaps with an idea in place of the one kept, leaving out gone swaps, which aren’t needs',
        () => withKept(NEEDS, 'sour cream', 'Plain Greek yogurt'),
        [{ insteadOf: 'sour cream', use: 'Plain Greek yogurt' }],
      ],
      [
        'the needs as the page shows them once swaps are kept',
        () =>
          asKept(NEEDS, [{ insteadOf: 'ground beef', use: 'Ground turkey' }]),
        [
          { match: 'ground beef', name: 'Ground beef', use: 'Ground turkey' },
          { match: 'sour cream', name: 'Sour cream' },
          { match: 'chicken broth', name: 'Chicken broth' },
        ],
      ],
      [
        'Keep for an idea whose need has no swap',
        () => keepState(idea('Ground turkey', 'ground beef'), NEEDS),
        'keep',
      ],
      [
        'Keep instead for one whose need has another',
        () => keepState(idea('Plain Greek yogurt', 'sour cream'), NEEDS),
        'instead',
      ],
      [
        'kept for the swap kept, ignoring case',
        () => keepState(idea('light sour cream', 'sour cream'), NEEDS),
        'kept',
      ],
      [
        'counts for a lighter version of the line’s own food',
        () => keepState(BROTH, NEEDS),
        'counts',
      ],
      [
        'none for one on a line without one need',
        () => keepState(idea('White pepper'), NEEDS),
        'none',
      ],
      [
        'none for one whose need the page doesn’t have',
        () => keepState(idea('Shallot', 'onion'), NEEDS),
        'none',
      ],
      [
        'what Keep is named',
        () => keepLabel(idea('Ground turkey'), 'Ground beef', false),
        'Keep ground turkey as your swap for ground beef',
      ],
      [
        'what Keep instead is named',
        () => keepLabel(idea('Fat-free sour cream'), 'sour cream', true),
        'Keep instead: fat-free sour cream as your swap for sour cream',
      ],
      [
        'what a lighter version says, by the need’s name',
        () => keepNote(BROTH, 'counts', NEEDS),
        'Your pantry counts it as chicken broth already.',
      ],
      [
        'what a lighter version says by its own match, without the need',
        () => keepNote(BROTH, 'counts', []),
        'Your pantry counts it as chicken broth already.',
      ],
      [
        'the swap kept, beside Keep instead',
        () =>
          keepNote(idea('Plain Greek yogurt', 'sour cream'), 'instead', NEEDS),
        'Your swap now: Light sour cream',
      ],
      [
        'nothing beside Keep',
        () => keepNote(idea('Ground turkey', 'ground beef'), 'keep', NEEDS),
        '',
      ],
      [
        'no notes when every idea can be kept and nothing’s gone',
        () => ideaNotes(['keep', 'instead', 'kept'], []),
        [],
      ],
      [
        'why ideas on a line without one need can’t be kept, with nothing to say of gone swaps without a Keep',
        () => ideaNotes(['none', 'counts'], GONE),
        [SWAP_IDEAS.cantKeep],
      ],
      [
        'which gone swaps keeping removes',
        () => ideaNotes(['counts', 'keep'], GONE),
        [
          'Keeping one also removes your swaps that aren’t in this recipe now: Ground turkey for black beans.',
        ],
      ],
    ])('gives %s', (_case, said, expected) => {
      expect(said()).toEqual(expected)
    })

    it('gives the first 60 lines as the page shows them, amount and name, with the name', () => {
      const ingredients = [
        { quantity: '1 lb', name: 'ground beef' },
        { quantity: '0.5 cup', name: 'sour cream' },
        { quantity: '', name: 'Salt' },
        ...Array.from({ length: 60 }, (_, at) => ({
          quantity: '1',
          name: `spice ${at}`,
        })),
      ]

      const lines = ideaLines(ingredients)

      expect(lines).toHaveLength(60)
      expect(lines.slice(0, 3)).toEqual([
        { label: '1 lb ground beef', name: 'ground beef' },
        { label: '½ cup sour cream', name: 'sour cream' },
        { label: 'Salt', name: 'Salt' },
      ])
      expect(lines.at(-1)).toEqual({ label: '1 spice 56', name: 'spice 56' })
    })

    describe('ideasAbout', () => {
      const ingredients = Array.from({ length: 61 }, (_, at) => ({
        quantity: '1',
        name: `spice ${at}`,
        section: 'Rub',
        swaps: ['paprika'],
      }))
      const about = ideasAbout({ title: 'Chili', ingredients })
      // The recipe with one of its lines changed
      const withLine = (at: number, change: object) => ({
        title: 'Chili',
        ingredients: ingredients.with(at, { ...ingredients[at], ...change }),
      })

      it.each([
        ['the title', { title: 'Chilli', ingredients }, false],
        ['a line’s amount', withLine(0, { quantity: '2' }), false],
        ['a line’s name', withLine(59, { name: 'cumin' }), false],
        ['a line’s swaps', withLine(0, { swaps: [] }), false],
        ['a section’s name', withLine(0, { section: 'For serving' }), false],
        ['a line past the first 60', withLine(60, { name: 'cumin' }), true],
      ])('is the same once %s changes: %s', (_case, changed, same) => {
        expect(ideasAbout(changed) === about).toBe(same)
      })
    })
  })

  describe('printedAddressOf', () => {
    it('gives the recipe’s page without the scheme, as paper has it', () => {
      expect(printedAddressOf(RECIPE)).toBe('www.feastplanner.app/recipes/7')
    })
  })
})

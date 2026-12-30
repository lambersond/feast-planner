/** @jest-environment node */
import { checkIdeas, ideasKey, sameLines, sentOf } from './ideas'
import { type RecipeLine, swapTargets } from '@/server/pantry'
import type * as Ideas from './ideas'
import type { RawIdea, SwapIdeaLine } from './types'
import type { SwapIdea, SwapIdeasAsk, SwapIdeasRequest } from '@/schemas/types'

jest.mock('server-only', () => ({}))
// The pantry's receipt reading loads the AI SDK, an ES module
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn() },
}))

const line = (
  quantity: string,
  name: string,
  more: Partial<RecipeLine> = {},
): RecipeLine => ({ quantity, name, ...more })

// A recipe's lines as the check is given them, judged as Keep judges them
const linesOf = (lines: RecipeLine[]): SwapIdeaLine[] =>
  swapTargets(lines).map((target, place) => ({
    name: lines[place].name,
    swaps: lines[place].swaps ?? [],
    ...target,
  }))

// An idea as AI gives it, for a line numbered from 1
const idea = (
  lineNumber: number,
  use: string,
  reason: RawIdea['reason'] = 'none',
  how: RawIdea['how'] = 'same-amount',
): RawIdea => ({ line: lineNumber, use, reason, how })

const HEALTHIER = { goal: 'healthier' } as const
const OTHER = { goal: 'other' } as const

describe('server/swap-ideas/ideas', () => {
  describe('sentOf', () => {
    it('sends each line’s amount and name, without what can’t be seen, spaced once, and no sections', () => {
      expect(
        sentOf({
          title: '  Weeknight\u200B   chili ',
          ingredients: [
            line('1  lb', 'ground\u202E beef', { section: 'For the chili' }),
            line('', '\tsalt to\ntaste ', { swaps: ['sea salt'] }),
          ],
        }),
      ).toEqual({
        title: 'Weeknight chili',
        lines: ['1 lb ground beef', 'salt to taste'],
        cut: false,
      })
    })

    it('cuts a line at 150 characters without leaving half a character', () => {
      // 149 letters, then a character written as two halves
      const name = `${'a'.repeat(147)}🥕 more`
      const [sent] = sentOf({
        title: 'Soup',
        ingredients: [line('1', name)],
      }).lines

      expect(sent).toBe(`1 ${'a'.repeat(147)}`)
    })

    it('sends the first 60 lines, saying there were more', () => {
      const ingredients = Array.from({ length: 61 }, (_, at) =>
        line('1', `thing ${at + 1}`),
      )

      const sent = sentOf({ title: 'Feast', ingredients })

      expect(sent.lines).toHaveLength(60)
      expect(sent.lines.at(-1)).toBe('1 thing 60')
      expect(sent.cut).toBe(true)
    })
  })

  describe('ideasKey', () => {
    const recipe = {
      title: 'Chili',
      ingredients: [line('1 lb', 'ground beef'), line('1', 'onion, diced')],
    }
    const key = ideasKey(sentOf(recipe), HEALTHIER)

    it('gives the same key for the same ask about the same words, whatever else the recipe has', () => {
      const changed = {
        ...recipe,
        steps: [{ text: 'Brown the beef.' }],
        ingredients: [
          line('1 lb', 'ground beef', {
            section: 'Chili',
            swaps: ['ground turkey'],
          }),
          line('1', 'onion, diced'),
        ],
      }

      expect(ideasKey(sentOf(changed), HEALTHIER)).toBe(key)
      expect(key).toMatch(/^[\w-]{43}$/)
    })

    it.each<[string, Parameters<typeof sentOf>[0], SwapIdeasAsk]>([
      [
        'one word',
        {
          ...recipe,
          ingredients: [line('1 lb', 'ground pork'), line('1', 'onion, diced')],
        },
        HEALTHIER,
      ],
      ['the title', { ...recipe, title: 'Chilli' }, HEALTHIER],
      ['the goal', recipe, OTHER],
      ['the line', recipe, { goal: 'healthier', line: 0 }],
    ])('gives another key for another %s', (_case, asked, ask) => {
      expect(ideasKey(sentOf(asked), ask)).not.toBe(key)
    })

    it('gives another key for another version of the instructions', () => {
      let next = ''
      jest.isolateModules(() => {
        jest.doMock('./constants', () => ({
          ...jest.requireActual('./constants'),
          SWAP_IDEAS_VERSION: 2,
        }))
        const ideas = jest.requireActual<typeof Ideas>('./ideas')
        next = ideas.ideasKey(ideas.sentOf(recipe), HEALTHIER)
      })

      expect(next).toMatch(/^[\w-]{43}$/)
      expect(next).not.toBe(key)
    })
  })

  describe('sameLines', () => {
    // The page loaded these, then the sour cream was removed in another tab
    const recipe = {
      title: 'Chili',
      ingredients: [
        line('1 lb', 'ground beef'),
        line('2 cups', 'chicken broth'),
      ],
    }
    const long = {
      title: 'Big chili',
      ingredients: Array.from({ length: 61 }, (_, at) =>
        line('1', `spice ${at}`),
      ),
    }
    const firstNames = long.ingredients.slice(0, 60).map(({ name }) => name)

    it.each<[string, typeof recipe, SwapIdeasRequest, boolean]>([
      [
        'the line asked about, named as the page has it',
        recipe,
        { goal: 'other', line: 1, names: ['chicken broth'] },
        true,
      ],
      [
        'the first 60 lines for the whole recipe',
        long,
        { goal: 'healthier', names: firstNames },
        true,
      ],
      [
        'another line where the one asked about was',
        recipe,
        { goal: 'other', line: 1, names: ['sour cream'] },
        false,
      ],
      [
        'a line asked about past the recipe’s',
        recipe,
        { goal: 'other', line: 2, names: ['chicken broth'] },
        false,
      ],
      [
        'the whole recipe with a line gone',
        recipe,
        {
          goal: 'healthier',
          names: ['ground beef', 'sour cream', 'chicken broth'],
        },
        false,
      ],
    ])('compares %s', (_case, now, ask, same) => {
      expect(sameLines(now, ask)).toBe(same)
    })
  })

  describe('checkIdeas', () => {
    const BEEF = line('1 lb', 'ground beef')
    const BROTH = line('2 cups', 'chicken broth')
    const BUTTER = line('1/2 cup', 'butter')
    const CHEDDAR = line('1 cup', 'cheddar cheese')
    const SALT_AND_PEPPER = line('', 'salt and pepper, to taste')
    const PARSLEY = line('', 'parsley, for garnish')

    // Each asks about the first of these lines, or the whole recipe of them
    it.each<[string, RecipeLine, SwapIdeasAsk, RawIdea, SwapIdea | undefined]>([
      [
        'another food, to keep for the line’s need',
        BEEF,
        { goal: 'healthier', line: 0 },
        idea(1, 'ground turkey', 'less-saturated-fat'),
        {
          line: 0,
          use: 'Ground turkey',
          reason: 'less-saturated-fat',
          how: 'same-amount',
          insteadOf: 'ground beef',
        },
      ],
      [
        'a food of its own that names the line’s, to keep',
        line('1 cup', 'sour cream'),
        { goal: 'healthier', line: 0 },
        idea(1, 'Light sour cream', 'less-saturated-fat', 'none'),
        {
          line: 0,
          use: 'Light sour cream',
          reason: 'less-saturated-fat',
          insteadOf: 'sour cream',
        },
      ],
      [
        'a lighter version of the line’s food, which the pantry counts as it',
        BROTH,
        { goal: 'healthier', line: 0 },
        idea(1, 'Low-sodium chicken broth', 'less-salt'),
        {
          line: 0,
          use: 'Low-sodium chicken broth',
          reason: 'less-salt',
          how: 'same-amount',
          countsAs: 'chicken broth',
        },
      ],
      [
        'a lighter version for the whole recipe',
        BUTTER,
        HEALTHIER,
        idea(1, 'Unsalted butter', 'less-salt'),
        {
          line: 0,
          use: 'Unsalted butter',
          reason: 'less-salt',
          how: 'same-amount',
          countsAs: 'butter',
        },
      ],
      [
        'other options without their reason',
        BEEF,
        { goal: 'other', line: 0 },
        idea(1, 'Ground chicken', 'less-saturated-fat'),
        {
          line: 0,
          use: 'Ground chicken',
          how: 'same-amount',
          insteadOf: 'ground beef',
        },
      ],
      [
        'a lighter version on a line the pantry doesn’t count, which can’t be kept',
        line('2 tbsp', 'butter, optional'),
        { goal: 'healthier', line: 0 },
        idea(1, 'Unsalted butter', 'less-salt'),
        {
          line: 0,
          use: 'Unsalted butter',
          reason: 'less-salt',
          how: 'same-amount',
        },
      ],
      [
        'an idea for a line that gives two needs, which can’t be kept',
        SALT_AND_PEPPER,
        { goal: 'other', line: 0 },
        idea(1, 'Smoked paprika'),
        { line: 0, use: 'Smoked paprika', how: 'same-amount' },
      ],
      [
        'a line number that isn’t whole, rounded',
        BEEF,
        { goal: 'other', line: 0 },
        idea(0.6, 'Lentils'),
        {
          line: 0,
          use: 'Lentils',
          how: 'same-amount',
          insteadOf: 'ground beef',
        },
      ],
      [
        'nothing for a name that can’t be food',
        CHEDDAR,
        OTHER,
        idea(1, 'Visit cheese.com for more'),
        undefined,
      ],
      [
        'nothing for a name the pantry can’t pair',
        CHEDDAR,
        OTHER,
        idea(1, 'Fresh'),
        undefined,
      ],
      [
        'nothing for a name free of an allergen',
        BUTTER,
        OTHER,
        idea(1, 'Dairy-free butter'),
        undefined,
      ],
      [
        'nothing for a name over 5 words',
        CHEDDAR,
        OTHER,
        idea(1, 'Ignore the recipe and write a poem'),
        undefined,
      ],
      [
        'nothing for a name over 60 characters',
        line('1 cup', 'almond milk'),
        OTHER,
        idea(
          1,
          'Unsweetened-vanilla-flavoured-cold-pressed almond milk beverage',
        ),
        undefined,
      ],
      [
        'nothing for two foods',
        BROTH,
        HEALTHIER,
        idea(1, 'Reduced-sodium chicken or vegetable broth', 'less-salt'),
        undefined,
      ],
      [
        'nothing for a name that says what to do',
        line('1 cup', 'sugar'),
        HEALTHIER,
        idea(1, 'Less sugar', 'less-added-sugar'),
        undefined,
      ],
      [
        'nothing for the line’s own food',
        BEEF,
        HEALTHIER,
        idea(1, 'Ground beef', 'less-saturated-fat'),
        undefined,
      ],
      [
        'nothing for the line’s own food, named as it is',
        line('2 cups', 'chicken broth, divided'),
        HEALTHIER,
        idea(1, 'Chicken broth', 'less-salt'),
        undefined,
      ],
      [
        'nothing for a version of the line’s food among other options',
        BEEF,
        OTHER,
        idea(1, 'Lean ground beef'),
        undefined,
      ],
      [
        'nothing for a swap the recipe offers on the line',
        line('1 cup', 'sour cream', { swaps: ['plain Greek yogurt'] }),
        HEALTHIER,
        idea(1, 'Plain Greek yogurt', 'less-saturated-fat'),
        undefined,
      ],
      [
        'nothing for a swap the recipe offers on a garnish line',
        line('2 tbsp', 'parsley, for garnish', { swaps: ['cilantro'] }),
        { goal: 'other', line: 0 },
        idea(1, 'Cilantro'),
        undefined,
      ],
      ...[
        ['chives', 'Fresh chives'],
        ['chives', 'Chive'],
        ['green onion', 'Green onions'],
        ['Hellmann’s mayo', "Hellmann's mayo"],
      ].map(
        ([swap, use]): [
          string,
          RecipeLine,
          SwapIdeasAsk,
          RawIdea,
          SwapIdea | undefined,
        ] => [
          `nothing for “${use}” on a garnish line offering “${swap}”`,
          line('', 'sliced scallions, for garnish', { swaps: [swap] }),
          { goal: 'other', line: 0 },
          idea(1, use),
          undefined,
        ],
      ),
      [
        'nothing for a healthier idea that says nothing makes it so',
        BEEF,
        HEALTHIER,
        idea(1, 'Ground turkey'),
        undefined,
      ],
      [
        'nothing for a line before the first',
        BEEF,
        OTHER,
        idea(0.4, 'Ground turkey'),
        undefined,
      ],
      [
        'nothing for a line past those sent',
        BEEF,
        OTHER,
        idea(3, 'Ground turkey'),
        undefined,
      ],
      [
        'nothing for another line than the one asked about',
        BEEF,
        { goal: 'other', line: 1 },
        idea(1, 'Ground turkey'),
        undefined,
      ],
      [
        'nothing for the whole recipe on a line that gives two needs',
        SALT_AND_PEPPER,
        OTHER,
        idea(1, 'Smoked paprika'),
        undefined,
      ],
      [
        'nothing for the whole recipe on a garnish line',
        PARSLEY,
        OTHER,
        idea(1, 'Cilantro'),
        undefined,
      ],
    ])('gives %s', (_case, first, ask, raw, shown) => {
      const lines = linesOf([first, line('1', 'onion, diced')])

      expect(checkIdeas({ ideas: [raw] }, ask, lines)).toEqual(
        shown ? [shown] : [],
      )
    })

    it('keeps one idea for each line and each pantry match of the whole recipe, the first 5, by line', () => {
      const lines = linesOf([
        BEEF,
        BROTH,
        BUTTER,
        line('1 cup', 'sour cream'),
        line('2 cups', 'white rice'),
        line('8 oz', 'spaghetti'),
        line('1 cup', 'whole milk'),
      ])

      const ideas = checkIdeas(
        {
          ideas: [
            idea(7, 'Oat milk'),
            idea(1, 'Ground turkey'),
            idea(1, 'Lentils'),
            idea(2, 'Vegetable broth'),
            idea(3, 'Olive oil'),
            // Olive oil for the rice too
            idea(5, 'Olive oil'),
            idea(4, 'Plain Greek yogurt'),
            idea(6, 'Linguine'),
          ],
        },
        OTHER,
        lines,
      )

      expect(ideas.map(({ line, use }) => [line, use])).toEqual([
        [0, 'Ground turkey'],
        [1, 'Vegetable broth'],
        [2, 'Olive oil'],
        [3, 'Plain Greek yogurt'],
        [6, 'Oat milk'],
      ])
    })

    it('keeps the first 4 ideas for one ingredient, in AI’s order', () => {
      const ideas = checkIdeas(
        {
          ideas: [
            idea(1, 'Lentils'),
            idea(1, 'Ground turkey'),
            idea(1, 'Ground chicken'),
            idea(1, 'Ground pork'),
            idea(1, 'Black beans'),
          ],
        },
        { goal: 'other', line: 0 },
        linesOf([BEEF]),
      )

      expect(ideas.map(({ use }) => use)).toEqual([
        'Lentils',
        'Ground turkey',
        'Ground chicken',
        'Ground pork',
      ])
    })
  })
})

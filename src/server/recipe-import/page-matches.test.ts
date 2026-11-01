/** @jest-environment node */
import { pageMatches } from './page-matches'
import type { RecipeInput } from '@/schemas/recipe-schema'

const CHILI: RecipeInput = {
  title: 'Grandma’s Chili',
  description: '',
  sourceUrl: 'https://chili.example.com/grandma',
  sourceName: '',
  imageUrl: '',
  prepTime: 0,
  cookTime: 0,
  totalTime: 0,
  servings: 6,
  tags: [],
  ingredients: [
    { quantity: '1 1/2 lbs', name: 'ground beef' },
    { quantity: '2 cups', name: 'kidney beans, drained' },
    { quantity: '1', name: 'onion, chopped' },
    { quantity: '½ tsp', name: 'ground cumin' },
    { quantity: '', name: 'Salt, to taste' },
  ],
  steps: [
    { text: 'Brown the beef with the onion in a large pot over medium heat.' },
    { text: 'Add the beans and cumin, and simmer for an hour.' },
    { text: 'Season with salt and serve.' },
  ],
  public: false,
}

// A page's text as pageText or a browser gives it, one block to a line
const page = (
  ingredients: string[],
  steps: string[],
  title = "Grandma's Chili",
) =>
  [
    title,
    'A winter favorite.',
    'Ingredients',
    ...ingredients,
    'Instructions',
    ...steps,
  ].join('\n')

// The chili's page, writing its amounts and punctuation its own way
const INGREDIENTS = [
  '- 1½ lbs. ground beef',
  '- 2 cups of kidney beans (drained)',
  '- 1 onion, chopped',
  '- 0.5 tsp ground cumin',
  '- Salt',
  'to taste',
]
const STEPS = [
  '1. Brown the beef with the onion in a large pot over medium heat.',
  '2. Add the beans and cumin, and simmer for an hour.',
  '3. Season with salt and serve.',
]

describe('server/recipe-import/page-matches', () => {
  it('finds the recipe on its page, however the page punctuates it', () => {
    expect(pageMatches(CHILI, page(INGREDIENTS, STEPS))).toBe(true)
  })

  it.each([
    ['1 1/2 cups', '- 1½ cups flour'],
    ['1 1/2 cups', '- 1.5 cups flour'],
    ['1½ cups', '- 1-1/2 cups flour'],
    ['½ cup', '- 0.5 cup flour'],
    ['2 cups', '- 2 cups of flour'],
  ])(
    'finds an amount of %s however the page writes it (%s)',
    (quantity, line) => {
      const flour = { ...CHILI, ingredients: [{ quantity, name: 'flour' }] }

      expect(pageMatches(flour, page([line], STEPS))).toBe(true)
    },
  )

  it('finds its section headings on the page too', () => {
    const sectioned = {
      ...CHILI,
      steps: CHILI.steps.map(step => ({ ...step, section: 'Stovetop' })),
    }

    expect(
      pageMatches(sectioned, page(INGREDIENTS, ['Stovetop', ...STEPS])),
    ).toBe(true)
  })

  it.each([
    [
      'another recipe',
      page(['- 2 lbs tomatoes'], ['1. Roast.'], 'Tomato Soup'),
    ],
    [
      'another amount in one of its ingredients',
      page(INGREDIENTS.with(3, '- 2 tbsp ground cumin'), STEPS),
    ],
    [
      'one of its steps ending another way',
      page(
        INGREDIENTS,
        STEPS.with(
          0,
          '1. Brown the beef with the onion in a large pot, then drain.',
        ),
      ),
    ],
    ['only two of its three steps', page(INGREDIENTS, STEPS.slice(0, 2))],
    [
      'its ingredients and steps under another title',
      page(INGREDIENTS, STEPS, 'Weeknight Beans'),
    ],
  ])('doesn’t find it on a page with %s', (_, text) => {
    expect(pageMatches(CHILI, text)).toBe(false)
  })

  it.each([
    [
      'an ingredient',
      {
        ingredients: [
          ...CHILI.ingredients,
          { quantity: '2 tbsp', name: 'bleach' },
        ],
      },
    ],
    [
      'a step',
      { steps: [...CHILI.steps, { text: 'Serve at chili.example.net.' }] },
    ],
    [
      'a section heading',
      {
        steps: CHILI.steps.map(step => ({
          ...step,
          section: 'Order the kit at scam.example',
        })),
      },
    ],
    [
      'a line with no words',
      { ingredients: [...CHILI.ingredients, { quantity: '', name: '!!!' }] },
    ],
  ])(
    'doesn’t find it when what was kept adds %s the page doesn’t show',
    (_, added) => {
      // However many of its other lines are there, and however often
      const padded = {
        ...CHILI,
        ingredients: [...CHILI.ingredients, ...CHILI.ingredients],
        ...added,
      }

      expect(pageMatches(padded, page(INGREDIENTS, STEPS))).toBe(false)
    },
  )

  it('finds nothing in a recipe with nothing to look for', () => {
    const empty = { ...CHILI, ingredients: [], steps: [] }

    expect(pageMatches(empty, page(INGREDIENTS, STEPS))).toBe(false)
  })
})

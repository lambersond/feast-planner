import {
  checkPastedRecipe,
  lacksOvenTemperature,
  orderedWarnings,
} from './check-pasted-recipe'
import type { PasteFacts } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

const FACTS: PasteFacts = {
  usedFormat: false,
  chatLink: false,
  asking: false,
  promptRemoved: false,
  onlyChat: false,
  longLine: false,
  warnings: [],
}

const recipeWith = (
  ingredients: number,
  steps: number,
  more: Partial<RecipeInput> = {},
): RecipeInput => ({
  title: 'Toast',
  description: '',
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  prepTime: 5,
  cookTime: 0,
  totalTime: 0,
  calories: 0,
  servings: 2,
  tags: ['ai drafted'],
  ingredients: Array.from({ length: ingredients }, () => ({
    quantity: '1 slice',
    name: 'bread',
  })),
  steps: Array.from({ length: steps }, () => ({ text: 'Toast it.' })),
  public: false,
  ...more,
})

const problemOf = (
  ingredients: number,
  steps: number,
  facts: Partial<PasteFacts> = {},
) =>
  checkPastedRecipe(recipeWith(ingredients, steps), { ...FACTS, ...facts })
    .problem

describe('checkPastedRecipe', () => {
  it.each([
    ['chat-link', 0, 0, { chatLink: true, asking: true }],
    [
      'still-asking',
      0,
      0,
      { asking: true, promptRemoved: true, onlyChat: true },
    ],
    [
      'pasted-prompt',
      0,
      0,
      { promptRemoved: true, onlyChat: true, longLine: true },
    ],
    ['line-too-long', 0, 0, { longLine: true, promptRemoved: true }],
    ['line-too-long', 2, 2, { longLine: true }],
    ['no-recipe', 0, 0, {}],
    ['no-ingredients', 0, 2, {}],
    ['no-steps', 2, 0, {}],
    ['still-asking', 2, 0, { asking: true }],
    ['no-steps', 2, 0, { asking: true, usedFormat: true }],
    [undefined, 2, 2, { asking: true }],
    ['too-many-ingredients', 201, 101, {}],
    ['too-many-steps', 200, 101, {}],
    [undefined, 200, 100, { chatLink: true, asking: true }],
  ])('gives %p first', (problem, ingredients, steps, facts) => {
    expect(problemOf(ingredients, steps, facts)).toBe(problem)
  })

  it('counts only rows and steps with text', () => {
    const recipe = recipeWith(0, 0, {
      ingredients: [{ quantity: ' ', name: '' }],
      steps: [{ text: '  ' }],
    })

    expect(checkPastedRecipe(recipe, FACTS).problem).toBe('no-recipe')
  })

  it('names the ingredients without an amount', () => {
    const recipe = recipeWith(1, 1, {
      ingredients: [
        { quantity: '2 cups', name: 'flour' },
        { quantity: '', name: 'Salt, to taste' },
        { quantity: '', name: ' Fresh cilantro ' },
        { quantity: '', name: 'parsley (optional)' },
        { quantity: '', name: '' },
      ],
    })

    expect(checkPastedRecipe(recipe, FACTS).missingAmounts).toEqual([
      'Fresh cilantro',
      'parsley (optional)',
    ])
  })

  it.each([
    [{}, []],
    [{ title: ' ' }, [{ code: 'no-title' }]],
    [{ servings: 0 }, [{ code: 'not-given', names: ['servings'] }]],
    [{ prepTime: 0 }, [{ code: 'not-given', names: ['times'] }]],
    [{ prepTime: 0, totalTime: 20 }, []],
    [
      { servings: 0, prepTime: 0 },
      [{ code: 'not-given', names: ['servings', 'times'] }],
    ],
    [{ steps: [{ text: 'Bake until golden.' }] }, [{ code: 'oven' }]],
  ])('warns of what %p lacks', (more, warnings) => {
    expect(checkPastedRecipe(recipeWith(1, 1, more), FACTS).warnings).toEqual(
      warnings,
    )
  })

  it("adds its warnings to the reader's, in the review's order", () => {
    const recipe = recipeWith(1, 1, { title: '' })
    const facts = { ...FACTS, warnings: [{ code: 'flat' } as const] }

    expect(checkPastedRecipe(recipe, facts).warnings).toEqual([
      { code: 'no-title' },
      { code: 'flat' },
    ])
  })
})

describe('lacksOvenTemperature', () => {
  it.each([
    'Bake for 20 minutes.',
    'Roast the chicken.',
    'Transfer to the oven.',
    'Keep baking until set.',
    'Put it in the roasting dish.',
  ])('reads %p as the oven', step => {
    expect(lacksOvenTemperature([step])).toBe(true)
  })

  it.each([
    'Add the baking powder.',
    'Line a baking sheet.',
    'Add the roasted red peppers.',
    'Warm the baked beans.',
    'Set it in a roasting pan.',
    'Heat the Dutch oven.',
    'Use the toaster oven.',
  ])('reads %p as not the oven', step => {
    expect(lacksOvenTemperature([step])).toBe(false)
  })

  it.each([
    'Heat the oven to 350°F.',
    'Heat to 180 C.',
    'Heat to 350F.',
    'Heat to 350 degrees.',
    'Heat to gas mark 4.',
    'Heat to 200º.',
  ])('is silenced by %p', temperature => {
    expect(lacksOvenTemperature(['Bake it.', temperature])).toBe(false)
  })
})

describe('orderedWarnings', () => {
  it('keeps one of each, in the order the review shows them', () => {
    expect(
      orderedWarnings([
        { code: 'dropped-text' },
        { code: 'several-versions', count: 2 },
        { code: 'dropped-text' },
        { code: 'missing-amounts', names: ['salt'] },
      ]),
    ).toEqual([
      { code: 'missing-amounts', names: ['salt'] },
      { code: 'several-versions', count: 2 },
      { code: 'dropped-text' },
    ])
  })
})

/** @jest-environment node */
import { problemsOf, tidyRecipe } from './check-recipe'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

const ingredients = [
  { amount: '1 cup', name: 'butter', section: 'Crust' },
  { name: 'Salt, to taste' },
]

const complete: AssistantRecipe = {
  title: 'Lemon bars',
  servings: 12,
  ingredients,
  steps: [{ text: 'Bake at 350°F for 20 minutes.', section: 'Crust' }],
}

const linesOf = (recipe: AssistantRecipe) =>
  problemsOf(tidyRecipe(recipe)).map(({ line }) => line)

describe('server/recipe-connector/check-recipe', () => {
  it('finds nothing missing in a complete recipe', () => {
    expect(problemsOf(tidyRecipe(complete))).toEqual([])
  })

  it.each<[string, AssistantRecipe, string]>([
    [
      'no-title',
      { ...complete, title: ' ' },
      'No title. Ask the user what the dish is called.',
    ],
    [
      'no-servings',
      { ...complete, servings: 0 },
      'No servings. Ask the user how many people it serves.',
    ],
    [
      'no-ingredients',
      { ...complete, ingredients: [] },
      'No ingredients. Ask the user what goes into it, with an amount for each.',
    ],
    [
      'unnamed-ingredients',
      { ...complete, ingredients: [...ingredients, { amount: '2' }] },
      '1 ingredient has an amount but no name. Ask the user what it is.',
    ],
    [
      'no-amounts',
      { ...complete, ingredients: [{ name: 'butter', amount: ' ' }] },
      'No amount for: "butter". Ask the user how much of each. Write "to taste" or "as needed" only if the user says so.',
    ],
    [
      'no-steps',
      { ...complete, steps: [{ text: ' ' }] },
      "No steps. Ask the user how it's made, step by step.",
    ],
  ])('says %s', (code, recipe, line) => {
    expect(problemsOf(tidyRecipe(recipe))).toEqual([{ code, line }])
  })

  it('says everything missing at once, in order', () => {
    const problems = problemsOf({
      ingredients: [{ amount: '2 cups' }, { amount: '1' }],
    })

    expect(problems.map(({ code }) => code)).toEqual([
      'no-title',
      'no-servings',
      'no-ingredients',
      'unnamed-ingredients',
      'no-steps',
    ])
    expect(problems[3].line).toBe(
      '2 ingredients have an amount but no name. Ask the user what they are.',
    )
  })

  it('counts space-only text as missing, even untidied', () => {
    const codes = problemsOf({
      title: ' ',
      servings: 2,
      ingredients: [{ amount: ' ', name: 'eggs' }],
      steps: [{ text: '\n' }],
    }).map(({ code }) => code)

    expect(codes).toEqual(['no-title', 'no-amounts', 'no-steps'])
  })

  it('lists names cleaned, cut short and counted past 10', () => {
    const names = [
      // Straight and curly quotes, then control and invisible characters
      'butter "salted\u201D',
      'sugar\u0007\n\u202Ewhite\u200B',
      'x'.repeat(60),
      ...Array.from({ length: 10 }, (_, index) => `spice ${index}`),
    ]

    const [line] = linesOf({
      ...complete,
      ingredients: names.map(name => ({ name })),
    })

    expect(line).toBe(
      `No amount for: "butter salted", "sugar white", "${'x'.repeat(40)}…", "spice 0", "spice 1", "spice 2", "spice 3", "spice 4", "spice 5", "spice 6", and 3 more. Ask the user how much of each. Write "to taste" or "as needed" only if the user says so.`,
    )
  })

  it('tidies text and drops empty rows, steps and labels', () => {
    expect(
      tidyRecipe({
        title: '  Lemon bars ',
        description: ' ',
        servings: 12,
        labels: [' dessert ', ''],
        ingredients: [
          { amount: ' 1 cup ', name: ' butter ', section: ' ' },
          { amount: ' ', name: '' },
        ],
        steps: [{ text: ' Bake. ', section: ' Crust ' }, { text: '  ' }],
      }),
    ).toEqual({
      title: 'Lemon bars',
      servings: 12,
      labels: ['dessert'],
      ingredients: [{ amount: '1 cup', name: 'butter' }],
      steps: [{ text: 'Bake.', section: 'Crust' }],
    })
  })
})

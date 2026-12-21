import {
  assistantRecipeLinkSchema,
  assistantRecipeSchema,
} from './assistant-recipe-schema'

const recipe = {
  title: 'Chili',
  servings: 6,
  labels: ['dinner'],
  ingredients: [{ amount: '1 can', name: 'beans', section: 'For the pot' }],
  steps: [{ text: 'Simmer for 1 hour.' }],
}

// What the assistant is told, after each problem's path
const messagesOf = (value: unknown) =>
  assistantRecipeSchema
    .safeParse(value)
    .error?.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`)

describe('schemas/assistant-recipe-schema', () => {
  it('takes a recipe with any part missing', () => {
    expect(assistantRecipeSchema.parse({})).toEqual({})
    expect(assistantRecipeSchema.parse(recipe)).toEqual(recipe)
  })

  it.each([
    [
      'servings as text',
      { servings: '6' },
      'servings: Give servings as a whole number, like 4. Ask the user how many people it serves.',
    ],
    [
      'minutes as text',
      { prepMinutes: '20 min' },
      'prepMinutes: Give minutes as a whole number, like 20.',
    ],
    [
      'ingredients as lines of text',
      { ingredients: ['2 cups flour'] },
      'ingredients.0: Give ingredients as a list like [{"amount": "2 cups", "name": "flour"}], one per ingredient.',
    ],
    [
      'steps as one paragraph',
      { steps: 'Mix, then bake.' },
      'steps: Give steps as a list like [{"text": "Heat the oven to 350°F."}], in order.',
    ],
    [
      'labels as one word',
      { labels: 'dinner' },
      'labels: Give labels as a list of short words, like ["dinner"].',
    ],
    [
      'more than 200 ingredients',
      { ingredients: Array.from({ length: 201 }, () => ({ name: 'salt' })) },
      'ingredients: More than 200 ingredients. Ask the user whether this is several recipes, and send them one at a time.',
    ],
    [
      'a step over 4,000 characters',
      { steps: [{ text: 'x'.repeat(4001) }] },
      'steps.0.text: A step is over 4,000 characters. Split it into steps of one action each.',
    ],
  ])('tells the assistant how to send %s', (_, value, message) => {
    expect(messagesOf(value)).toEqual([message])
  })

  it('leaves room for "ai drafted" in the labels', () => {
    const labels = Array.from({ length: 20 }, (_, index) => `label ${index}`)

    expect(messagesOf({ labels })).toEqual([
      'labels: Give labels as a list of short words, like ["dinner"].',
    ])
  })

  it('drops pictures, sources and the public flag', () => {
    const parsed = assistantRecipeSchema.parse({
      ...recipe,
      imageUrl: 'https://example.com/chili.jpg',
      sourceUrl: 'https://example.com/chili',
      public: true,
    })

    expect(parsed).toEqual(recipe)
  })

  it('reads a link’s recipe only in version 1', () => {
    expect(assistantRecipeLinkSchema.safeParse({ v: 1, recipe }).success).toBe(
      true,
    )
    expect(assistantRecipeLinkSchema.safeParse({ v: 2, recipe }).success).toBe(
      false,
    )
  })
})

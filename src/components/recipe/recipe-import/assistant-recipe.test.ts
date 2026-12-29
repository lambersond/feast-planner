import { importedFromAssistant } from './assistant-recipe'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'

const CHILI: AssistantRecipe = {
  title: 'Weeknight Chili',
  servings: 6,
  description: 'A quick chili for busy nights.',
  prepMinutes: 15,
  cookMinutes: 45,
  totalMinutes: 60,
  labels: ['Dinner'],
  ingredients: [
    { amount: '1 lb', name: 'ground beef' },
    { amount: '1 cup', name: 'shredded cheddar', section: 'To serve' },
  ],
  steps: [
    { text: 'Brown the beef.' },
    { text: 'Top with the cheddar.', section: 'To serve' },
  ],
}

describe('importedFromAssistant', () => {
  it('opens the recipe for the review as written with an assistant', () => {
    expect(importedFromAssistant(CHILI)).toEqual({
      recipe: {
        title: 'Weeknight Chili',
        description: 'A quick chili for busy nights.',
        sourceUrl: '',
        sourceName: '',
        imageUrl: '',
        prepTime: 15,
        cookTime: 45,
        totalTime: 60,
        calories: 0,
        servings: 6,
        tags: ['ai drafted', 'dinner'],
        ingredients: [
          { quantity: '1 lb', name: 'ground beef', section: undefined },
          { quantity: '1 cup', name: 'shredded cheddar', section: 'To serve' },
        ],
        steps: [
          { text: 'Brown the beef.', section: undefined },
          { text: 'Top with the cheddar.', section: 'To serve' },
        ],
        public: false,
      },
      warnings: [],
      found: true,
      readFrom: 'assistant',
    })
  })

  it('warns of what the review shows for a recipe pasted from an assistant', () => {
    const imported = importedFromAssistant({
      ...CHILI,
      servings: undefined,
      prepMinutes: undefined,
      cookMinutes: undefined,
      totalMinutes: undefined,
      labels: undefined,
      steps: [{ text: 'Bake until bubbling.' }],
    })

    expect(imported?.recipe).toMatchObject({
      servings: 0,
      prepTime: 0,
      tags: ['ai drafted'],
    })
    expect(imported?.warnings.map(warning => warning.text)).toEqual([
      expect.stringContaining('servings'),
      expect.stringContaining('oven'),
    ])
  })

  it.each([
    ['no steps', { ...CHILI, steps: [] }],
    ['only blank steps', { ...CHILI, steps: [{ text: ' ' }] }],
    ['no ingredients', { ...CHILI, ingredients: undefined }],
    ['nothing at all', {}],
  ])('opens nothing for a recipe with %s', (_, recipe: AssistantRecipe) => {
    expect(importedFromAssistant(recipe)).toBeUndefined()
  })
})

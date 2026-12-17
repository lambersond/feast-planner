import { recipeFromJson } from './from-json'
import { OUR_JSON, SCHEMA_ORG_FENCE } from './samples'

const RECIPE = {
  title: 'Toast',
  ingredients: ['2 slices bread'],
  steps: ['Toast.'],
}
const json = (value: unknown) => JSON.stringify(value, undefined, 2)

describe('recipeFromJson', () => {
  it.each([
    ['the whole text', json(RECIPE)],
    ['a json fence', `Here you go:\n\`\`\`json\n${json(RECIPE)}\n\`\`\``],
    ['a fence with no language', `~~~\n${json(RECIPE)}\n~~~`],
    [
      'a fenced object between chat',
      `[as requested]\n\`\`\`\n${json(RECIPE)}\n\`\`\`\n[as requested]`,
    ],
    ['lines from { to }', `Sure!\n${json(RECIPE)}\nEnjoy!`],
    ['an array', json([{ '@type': 'Person' }, RECIPE])],
    [
      '@graph',
      json({
        '@graph': [{ '@type': 'WebPage' }, { ...RECIPE, '@type': 'Recipe' }],
      }),
    ],
    ['curly quotes', json(RECIPE).replaceAll('"', '“')],
  ])('finds the recipe in %s', (_name, text) => {
    expect(recipeFromJson(text)?.title).toBe('Toast')
  })

  it('looks in a fence first', () => {
    const text = `${json({ ...RECIPE, title: 'Outside' })}\n\`\`\`json\n${json(RECIPE)}\n\`\`\``

    expect(recipeFromJson(text)?.title).toBe('Toast')
  })

  it.each([
    ['text', 'Ingredients:\n- 2 eggs'],
    ['JSON that is not a recipe', json({ answer: 42 })],
    ['another type', json({ '@type': 'Person', name: 'Ada' })],
    ['broken JSON', '{ "title": "Toast", }'],
  ])('finds none in %s', (_name, text) => {
    expect(recipeFromJson(text)).toBeUndefined()
  })

  it('maps our keys, amounts in parts, groups and sections', () => {
    expect(recipeFromJson(OUR_JSON)).toMatchObject({
      title: 'Weeknight Chili',
      description: 'A quick chili for busy nights.',
      servings: '6',
      prepTime: 15,
      cookTime: '45 minutes',
      labels: ['dinner'],
      ingredients: [
        { quantity: '1 lb', name: 'ground beef' },
        { quantity: '2 cups', name: 'chicken broth, warm' },
        { quantity: '1 cup', name: 'shredded cheddar', section: 'To serve' },
        { quantity: '', name: 'sour cream, for serving', section: 'To serve' },
      ],
      steps: [
        {
          text: 'Brown the beef in a large pot over medium heat, about 8 minutes.',
        },
        { text: 'Add the broth and simmer for 30 minutes.' },
        {
          text: 'Top each bowl with cheddar and sour cream.',
          section: 'To serve',
        },
      ],
    })
  })

  it("maps schema.org's keys, and ignores its link and picture", () => {
    const parts = recipeFromJson(SCHEMA_ORG_FENCE)

    expect(parts).toMatchObject({
      title: 'Fudgy Brownies',
      servings: '16',
      prepTime: 'PT15M',
      labels: ['Dessert'],
    })
    expect(parts?.steps[0].text).toContain('8" pan')
    expect(JSON.stringify(parts)).not.toMatch(/https?:/)
  })

  it.each([
    [
      { section: 'Glaze', items: ['1 cup sugar'] },
      { quantity: '1 cup', name: 'sugar', section: 'Glaze' },
    ],
    [
      { amount: 3, ingredient: 'eggs', group: 'FOR THE DOUGH' },
      { quantity: '3', name: 'eggs', section: 'For the dough' },
    ],
    [
      { quantity: '1/2', units: 'tsp', name: 'salt', preparation: 'fine' },
      { quantity: '1/2 tsp', name: 'salt, fine' },
    ],
  ])('reads the ingredient %p', (item, row) => {
    expect(
      recipeFromJson(json({ name: 'Cake', recipeIngredient: [item] }))
        ?.ingredients,
    ).toEqual([expect.objectContaining(row)])
  })

  it.each([
    ['text', 'Mix.\nBake.', [{ text: 'Mix.' }, { text: 'Bake.' }]],
    ['{text}', [{ text: 'Mix.' }], [{ text: 'Mix.' }]],
    ['HowToStep', [{ '@type': 'HowToStep', text: 'Mix.' }], [{ text: 'Mix.' }]],
    [
      'HowToSection',
      [
        {
          '@type': 'HowToSection',
          name: 'Glaze',
          itemListElement: [{ text: 'Whisk.' }],
        },
      ],
      [{ text: 'Whisk.', section: 'Glaze' }],
    ],
    [
      '{section, items}',
      [{ section: 'TO SERVE', items: ['Slice.'] }],
      [{ text: 'Slice.', section: 'To serve' }],
    ],
  ])('reads steps given as %s', (_name, steps, rows) => {
    expect(
      recipeFromJson(json({ title: 'Cake', recipeInstructions: steps }))?.steps,
    ).toEqual(rows.map(row => expect.objectContaining(row)))
  })

  it('reads what is still missing, case-insensitive keys and comma labels', () => {
    expect(
      recipeFromJson(
        json({
          TITLE: 'Cake',
          Tags: 'cake, sweet',
          StillMissing: ['oven temperature'],
        }),
      ),
    ).toMatchObject({
      title: 'Cake',
      labels: ['cake', ' sweet'],
      stillMissing: ['oven temperature'],
    })
  })
})

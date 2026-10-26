import {
  groupIngredients,
  hasSeveralLines,
  ingredientsFromText,
  stepsFromText,
} from './recipe-lines'

describe('utils/recipe-lines', () => {
  describe('ingredientsFromText', () => {
    it('splits each line into its amount and ingredient', () => {
      expect(
        ingredientsFromText('2 cups flour\n1 tsp salt\nsalt to taste'),
      ).toEqual([
        { quantity: '2 cups', name: 'flour' },
        { quantity: '1 tsp', name: 'salt' },
        { quantity: '', name: 'salt to taste' },
      ])
    })

    it('turns headings into sections for the lines after them', () => {
      expect(
        ingredientsFromText(
          '500 g pasta\nFor the sauce:\n2 tbsp butter\nSAUCE\n1 cup cream',
        ),
      ).toEqual([
        { quantity: '500 g', name: 'pasta' },
        { quantity: '2 tbsp', name: 'butter', section: 'For the sauce' },
        { quantity: '1 cup', name: 'cream', section: 'SAUCE' },
      ])
    })

    it('reads a list typed all in capitals as ingredients, not headings', () => {
      expect(
        ingredientsFromText(
          '2 CUPS FLOUR\n1 TSP SALT\nPEPPER\n3 EGGS\nSALT AND PEPPER TO TASTE',
        ),
      ).toEqual([
        { quantity: '2 CUPS', name: 'FLOUR' },
        { quantity: '1 TSP', name: 'SALT' },
        { quantity: '', name: 'PEPPER' },
        { quantity: '3', name: 'EGGS' },
        { quantity: '', name: 'SALT AND PEPPER TO TASTE' },
      ])
    })

    it('keeps a heading that nothing follows, as an ingredient', () => {
      expect(
        ingredientsFromText('2 cups flour\nMSG\nFor the sauce:\nTo serve'),
      ).toEqual([
        { quantity: '2 cups', name: 'flour' },
        { quantity: '', name: 'MSG' },
        { quantity: '', name: 'For the sauce:' },
        { quantity: '', name: 'To serve' },
      ])
    })

    it('still drops headings nothing follows in what’s imported', () => {
      expect(groupIngredients(['2 cups flour', 'MSG'])).toEqual([
        { text: '2 cups flour' },
      ])
      expect(groupIngredients(['SAUCE', '1 CUP CREAM'])).toEqual([
        { text: '1 CUP CREAM', section: 'SAUCE' },
      ])
    })

    it.each([
      ['Ingredients\n2 cups flour'],
      ['INGREDIENTS\n2 cups flour'],
      ['Ingredients:\n2 cups flour'],
      ['### Ingredients\n2 cups flour'],
      ['**Ingredients**\n2 cups flour'],
    ])('leaves out the list’s own title in %p', text => {
      expect(ingredientsFromText(text)).toEqual([
        { quantity: '2 cups', name: 'flour' },
      ])
    })

    it.each([
      ['**For the sauce:**'],
      ['**For the sauce**:'],
      ['__Sauce__'],
      ['- **For the sauce**'],
      ['## Sauce'],
    ])('reads Markdown’s %p as a heading', heading => {
      const [{ section }] = ingredientsFromText(`${heading}\n2 tbsp butter`)
      expect(section).toMatch(/^(?:For the sauce|Sauce)$/)
    })

    it('puts lines before any heading in the section they’re added to', () => {
      expect(
        ingredientsFromText('1 lemon\nTo serve\n1 sprig mint', 'For the cake'),
      ).toEqual([
        { quantity: '1', name: 'lemon', section: 'For the cake' },
        { quantity: '1 sprig', name: 'mint', section: 'To serve' },
      ])
    })

    it.each([
      ['- 2 eggs', '2', 'eggs'],
      ['• 2 eggs', '2', 'eggs'],
      ['* 2 eggs', '2', 'eggs'],
      ['1. 2 eggs', '2', 'eggs'],
      ['1) 2 eggs', '2', 'eggs'],
      ['12. pinch of salt', '', 'pinch of salt'],
      ['● 2 eggs', '2', 'eggs'],
      ['◦ 2 eggs', '2', 'eggs'],
      ['▪ 2 eggs', '2', 'eggs'],
      ['■ 2 eggs', '2', 'eggs'],
      ['○ 2 eggs', '2', 'eggs'],
      ['➤ 2 eggs', '2', 'eggs'],
      ['► 2 eggs', '2', 'eggs'],
      ['✓ 2 eggs', '2', 'eggs'],
      ['✔️ 2 eggs', '2', 'eggs'],
      ['‐ 2 eggs', '2', 'eggs'],
      ['o\t2 eggs', '2', 'eggs'],
      ['§\t2 eggs', '2', 'eggs'],
      ['- [ ] 2 eggs', '2', 'eggs'],
      ['* [x] 2 eggs', '2', 'eggs'],
    ])('drops the bullet from %p', (line, quantity, name) => {
      expect(ingredientsFromText(line)).toEqual([{ quantity, name }])
    })

    it('keeps words that start like a bullet', () => {
      expect(ingredientsFromText('onion\norange zest')).toEqual([
        { quantity: '', name: 'onion' },
        { quantity: '', name: 'orange zest' },
      ])
    })

    it('keeps an amount that looks like a list number', () => {
      expect(
        ingredientsFromText('1.5 kg potatoes\n1 (15 oz) can beans'),
      ).toEqual([
        { quantity: '1.5 kg', name: 'potatoes' },
        { quantity: '1 (15 oz) can', name: 'beans' },
      ])
    })

    it('skips empty lines, and lines that were only a bullet', () => {
      expect(ingredientsFromText('\n2 eggs\r\n\n  \n-\n1 cup milk\n')).toEqual([
        { quantity: '2', name: 'eggs' },
        { quantity: '1 cup', name: 'milk' },
      ])
    })

    it('reads dictated lines', () => {
      expect(ingredientsFromText('two cups flour\none teaspoon salt')).toEqual([
        { quantity: '', name: 'two cups flour' },
        { quantity: '', name: 'one teaspoon salt' },
      ])
    })
  })

  describe('stepsFromText', () => {
    it('makes each line a step, without its number or bullet', () => {
      expect(
        stepsFromText(
          '1. Heat the oven.\n2) Mix the flour.\nStep 3: Knead.\nSTEP 4 - Rest.\n• Bake.',
        ),
      ).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Mix the flour.' },
        { text: 'Knead.' },
        { text: 'Rest.' },
        { text: 'Bake.' },
      ])
    })

    it.each([
      ['◦ Heat the oven.\n◦ Bake.'],
      ['● Heat the oven.\n● Bake.'],
      ['o\tHeat the oven.\no\tBake.'],
      ['- [ ] Heat the oven.\n- [x] Bake.'],
      ['✓ Heat the oven.\n➤ Bake.'],
    ])('drops the bullets from %p', text => {
      expect(stepsFromText(text)).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    it.each([
      ['Method\n1. Heat the oven.\n2. Bake.'],
      ['Instructions:\n1. Heat the oven.\n2. Bake.'],
      ['### Directions\nHeat the oven.\nBake.'],
      ['**Steps**\nHeat the oven.\nBake.'],
    ])('leaves out the list’s own title in %p', text => {
      expect(stepsFromText(text)).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    it('splits a numbered paragraph pasted with its title', () => {
      expect(
        stepsFromText('Method\n1. Heat the oven. 2. Mix the flour.'),
      ).toEqual([{ text: 'Heat the oven.' }, { text: 'Mix the flour.' }])
    })

    it('keeps numbers that are part of the step', () => {
      expect(stepsFromText('350 degrees for 1 hour.\n2.5 cups go in.')).toEqual(
        [{ text: '350 degrees for 1 hour.' }, { text: '2.5 cups go in.' }],
      )
    })

    it('splits a single paragraph on its own numbering', () => {
      expect(
        stepsFromText(
          '1. Heat the oven. 2. Mix the flour. 3. Bake for 20 min.',
        ),
      ).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Mix the flour.' },
        { text: 'Bake for 20 min.' },
      ])
    })

    it('leaves a single step whole', () => {
      expect(stepsFromText('1. Heat the oven. Then mix.')).toEqual([
        { text: 'Heat the oven. Then mix.' },
      ])
    })

    it('skips empty lines and numbers on their own line', () => {
      expect(stepsFromText('Step 1\nHeat the oven.\n\n2.\nBake.\n')).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    it('puts the steps in the section they’re added to', () => {
      expect(stepsFromText('Whisk.\nPour.', 'Dressing')).toEqual([
        { text: 'Whisk.', section: 'Dressing' },
        { text: 'Pour.', section: 'Dressing' },
      ])
    })
  })

  it.each([
    ['one line', 'flour', false],
    ['one line and a newline', 'flour\n', false],
    ['empty lines around one', '\n\nflour\n  \n', false],
    ['two lines', 'flour\nsalt', true],
  ])('says whether %s has several lines', (_, text, several) => {
    expect(hasSeveralLines(text)).toBe(several)
  })
})

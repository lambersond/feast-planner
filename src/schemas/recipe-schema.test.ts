import {
  isEmptyIngredient,
  measuredRecipeFormSchema,
  recipeFormSchema,
  recipePhotoRequestSchema,
  recipeSchema,
  relabelSchema,
  type RecipeInput,
} from './recipe-schema'

const valid: RecipeInput = {
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: '',
  prepTime: 10,
  cookTime: 30,
  totalTime: 40,
  servings: 4,
  tags: ['Soup', 'soup', ' Winter '],
  ingredients: [{ quantity: '2 lbs', name: 'tomatoes' }],
  steps: [{ text: 'Roast.', section: 'Prep' }],
  public: false,
}

describe('schemas/recipe-schema', () => {
  it('accepts a complete recipe and normalizes tags', () => {
    const result = recipeSchema.parse(valid)

    expect(result.tags).toEqual(['soup', 'winter'])
    expect(result.steps).toEqual([{ text: 'Roast.', section: 'Prep' }])
  })

  it('requires a title', () => {
    const result = recipeSchema.safeParse({ ...valid, title: '  ' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]).toMatchObject({
      path: ['title'],
      message: 'Title is required',
    })
  })

  it.each(['javascript:alert(1)', 'ftp://example.com/x', 'not a url'])(
    'rejects the link %p',
    sourceUrl => {
      expect(recipeSchema.safeParse({ ...valid, sourceUrl }).success).toBe(
        false,
      )
    },
  )

  it('allows an empty link and image', () => {
    expect(
      recipeSchema.safeParse({ ...valid, sourceUrl: '', imageUrl: '' }).success,
    ).toBe(true)
  })

  it('rejects fractional or negative minutes', () => {
    expect(recipeSchema.safeParse({ ...valid, prepTime: 1.5 }).success).toBe(
      false,
    )
    expect(recipeSchema.safeParse({ ...valid, cookTime: -1 }).success).toBe(
      false,
    )
  })

  it('takes calories a serving, or none', () => {
    expect(recipeSchema.parse(valid).calories).toBe(0)
    expect(recipeSchema.parse({ ...valid, calories: 450 }).calories).toBe(450)
    expect(
      recipeSchema.safeParse({ ...valid, calories: 10_001 }).error?.issues[0],
    ).toMatchObject({
      path: ['calories'],
      message: 'Use up to 10,000 calories a serving',
    })
    expect(recipeSchema.safeParse({ ...valid, calories: -1 }).success).toBe(
      false,
    )
    expect(recipeSchema.safeParse({ ...valid, calories: 12.5 }).success).toBe(
      false,
    )
  })

  it('rejects empty ingredients and steps', () => {
    expect(
      recipeSchema.safeParse({
        ...valid,
        ingredients: [{ quantity: '1', name: '' }],
      }).success,
    ).toBe(false)
    expect(
      recipeSchema.safeParse({ ...valid, steps: [{ text: ' ' }] }).success,
    ).toBe(false)
  })

  describe('an ingredient’s swaps', () => {
    const beef = { quantity: '1 lb', name: 'ground beef' }
    const onion = { quantity: '1', name: 'onion' }

    it('keeps the swaps a line offers, trimmed, and gives none to a line without', () => {
      const result = recipeSchema.parse({
        ...valid,
        ingredients: [{ ...beef, swaps: [' ground turkey '] }, onion],
      })

      expect(result.ingredients).toStrictEqual([
        { ...beef, swaps: ['ground turkey'] },
        onion,
      ])
    })

    it.each([
      ['a 4th swap', ['turkey', 'chicken', 'pork', 'lamb'], []],
      ['an 81-character swap', ['x'.repeat(81)], [0]],
      ['an empty swap', ['  '], [0]],
    ])('refuses %s', (_, swaps, at) => {
      const result = recipeSchema.safeParse({
        ...valid,
        ingredients: [{ ...beef, swaps }],
      })

      expect(result.error?.issues).toEqual([
        expect.objectContaining({ path: ['ingredients', 0, 'swaps', ...at] }),
      ])
    })

    it('drops the form’s empty boxes, and the swaps once none are left', () => {
      const result = recipeFormSchema.parse({
        ...valid,
        ingredients: [
          { ...beef, swaps: ['ground turkey', ' ', ''] },
          { ...onion, swaps: ['  '] },
          { quantity: '', name: '', swaps: [''] },
        ],
      })

      expect(result.ingredients).toStrictEqual([
        { ...beef, swaps: ['ground turkey'] },
        onion,
      ])
    })

    it('refuses a swap with no ingredient in the form, on its row’s ingredient', () => {
      const row = { quantity: '', name: '', swaps: ['ground turkey'] }

      expect(isEmptyIngredient(row)).toBe(false)
      expect(
        recipeFormSchema.safeParse({ ...valid, ingredients: [row] }).error
          ?.issues,
      ).toEqual([
        expect.objectContaining({
          path: ['ingredients', 0, 'name'],
          message: 'Enter the ingredient',
        }),
      ])
    })
  })

  describe('in the recipe form', () => {
    it('drops rows left completely empty', () => {
      const result = recipeFormSchema.parse({
        ...valid,
        ingredients: [
          { quantity: ' ', name: '' },
          { quantity: '2 lbs', name: 'tomatoes' },
          { quantity: '', name: '  ', section: 'To finish' },
        ],
        steps: [{ text: '' }, { text: 'Roast.' }, { text: ' \n ' }],
      })

      expect(result.ingredients).toEqual([
        { quantity: '2 lbs', name: 'tomatoes' },
      ])
      expect(result.steps).toEqual([{ text: 'Roast.' }])
    })

    it('saves a recipe whose rows are all empty with none', () => {
      const result = recipeFormSchema.parse({
        ...valid,
        ingredients: [{ quantity: '', name: '' }],
        steps: [{ text: '' }],
      })

      expect(result.ingredients).toEqual([])
      expect(result.steps).toEqual([])
    })

    it('still refuses an amount with no ingredient, on its own row', () => {
      const result = recipeFormSchema.safeParse({
        ...valid,
        ingredients: [
          { quantity: '', name: '' },
          { quantity: '1 tsp', name: ' ' },
        ],
      })

      expect(result.success).toBe(false)
      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ['ingredients', 1, 'name'],
          message: 'Enter the ingredient',
        }),
      ])
    })

    describe('sections', () => {
      const SAUCE = { section: 'Sauce', sectionKey: 's1' }

      it('saves rows by their section’s name, without the key the form tells sections apart by', () => {
        const result = recipeFormSchema.parse({
          ...valid,
          ingredients: [{ quantity: '1', name: 'lemon', ...SAUCE }],
          // Neighbours with the same name are one section once saved
          steps: [
            { text: 'Melt.', ...SAUCE },
            { text: 'Stir.', section: ' Sauce ', sectionKey: 's2' },
          ],
        })

        expect(result.ingredients).toEqual([
          { quantity: '1', name: 'lemon', section: 'Sauce' },
        ])
        expect(result.steps).toEqual([
          { text: 'Melt.', section: 'Sauce' },
          { text: 'Stir.', section: 'Sauce' },
        ])
      })

      it('refuses a section with something in it but no name, on its heading', () => {
        const unnamed = { section: ' ', sectionKey: 's2' }
        const result = recipeFormSchema.safeParse({
          ...valid,
          ingredients: [
            { quantity: '', name: 'salt', section: '', sectionKey: 's1' },
          ],
          steps: [
            { text: 'Melt.', ...SAUCE },
            { text: '', ...unnamed },
            { text: 'Stir.', ...unnamed },
          ],
        })

        expect(result.error?.issues).toEqual([
          expect.objectContaining({
            path: ['ingredients', 0, 'section'],
            message: 'Name this section, or remove it.',
          }),
          expect.objectContaining({
            path: ['steps', 1, 'section'],
            message: 'Name this section, or remove it.',
          }),
        ])
      })

      it('drops a section without a name when nothing’s in it, as it does empty rows', () => {
        const result = recipeFormSchema.parse({
          ...valid,
          steps: [
            { text: 'Melt.', ...SAUCE },
            { text: ' ', section: '', sectionKey: 's2' },
          ],
        })

        expect(result.steps).toEqual([{ text: 'Melt.', section: 'Sauce' }])
      })
    })

    it('counts only the rows it keeps against the limits', () => {
      const ingredients = Array.from({ length: 200 }, (_, i) => ({
        quantity: '1',
        name: `spice ${i}`,
      }))

      expect(
        recipeFormSchema.safeParse({
          ...valid,
          ingredients: [...ingredients, { quantity: '', name: '' }],
        }).success,
      ).toBe(true)
      expect(
        recipeFormSchema.safeParse({
          ...valid,
          ingredients: [...ingredients, { quantity: '', name: 'salt' }],
        }).success,
      ).toBe(false)
    })
  })

  describe('in the recipe form, when each ingredient needs an amount', () => {
    const rows = [
      { quantity: '', name: '' },
      { quantity: '', name: 'Fresh cilantro' },
      { quantity: '', name: 'Salt, to taste' },
      { quantity: '2 cups', name: 'broth' },
      { quantity: '', name: '  ', section: 'To serve' },
    ]

    it('refuses an ingredient without an amount, on its amount, and takes one in the name', () => {
      const result = measuredRecipeFormSchema.safeParse({
        ...valid,
        ingredients: rows,
      })

      expect(result.error?.issues).toEqual([
        expect.objectContaining({
          path: ['ingredients', 1, 'quantity'],
          message: 'Add an amount, like “1 tsp”, “a pinch” or “to taste”.',
        }),
      ])
    })

    it('drops empty rows once each has an amount', () => {
      const result = measuredRecipeFormSchema.parse({
        ...valid,
        ingredients: rows.with(1, { quantity: 'a handful', name: 'cilantro' }),
      })

      expect(result.ingredients).toEqual([
        { quantity: 'a handful', name: 'cilantro' },
        { quantity: '', name: 'Salt, to taste' },
        { quantity: '2 cups', name: 'broth' },
      ])
    })

    it('leaves the form’s usual rules unchanged otherwise', () => {
      expect(
        recipeFormSchema.safeParse({ ...valid, ingredients: rows }).success,
      ).toBe(true)
    })
  })

  it('caps the number of tags', () => {
    const tags = Array.from({ length: 21 }, (_, i) => `tag ${i}`)

    expect(recipeSchema.safeParse({ ...valid, tags }).success).toBe(false)
  })

  describe('a photo to put on a recipe', () => {
    it('takes the address it was given, trimmed', () => {
      expect(
        recipePhotoRequestSchema.parse({ url: ' https://x.example/p.jpg ' }),
      ).toEqual({ url: 'https://x.example/p.jpg' })
    })

    it.each([
      ['no address', { url: '  ' }, 'Add a photo first'],
      [
        'a very long one',
        { url: `https://x.example/${'a'.repeat(3000)}` },
        'That photo’s address is too long',
      ],
    ])('turns away %s', (_, body, message) => {
      const result = recipePhotoRequestSchema.safeParse(body)
      expect(result.success).toBe(false)
      expect(result.error?.issues[0].message).toBe(message)
    })
  })

  describe('labels to change across recipes', () => {
    it('takes the labels as tags are kept, each once', () => {
      expect(
        relabelSchema.parse({
          from: [' Main-Dish', 'main-dish', 'main dish'],
          to: ' Dinner ',
        }),
      ).toEqual({ from: ['main-dish', 'main dish'], to: 'dinner' })
    })

    it('takes them off with nothing to change them to', () => {
      expect(relabelSchema.parse({ from: ['quick'] })).toEqual({
        from: ['quick'],
      })
    })

    it.each([
      ['no body', undefined, 'Pick the labels to change'],
      ['no labels', { from: [] }, 'Pick the labels to change'],
      [
        'too many at once',
        { from: Array.from({ length: 51 }, (_, i) => `tag ${i}`) },
        'Pick up to 50 labels at once',
      ],
      ['a blank label', { from: ['  '] }, 'A label is 1 to 40 characters'],
      [
        'a blank one to change to',
        { from: ['quick'], to: ' ' },
        'A label is 1 to 40 characters',
      ],
      [
        'a long one to change to',
        { from: ['quick'], to: 'x'.repeat(41) },
        'A label is 1 to 40 characters',
      ],
      [
        'changing a label to itself',
        { from: ['main dish', 'quick'], to: ' Main Dish' },
        'Change them to a label that isn’t one of them',
      ],
    ])('turns away %s', (_, body, message) => {
      const result = relabelSchema.safeParse(body)

      expect(result.success).toBe(false)
      expect(result.error?.issues[0].message).toBe(message)
    })
  })
})

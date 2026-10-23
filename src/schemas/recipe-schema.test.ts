import {
  recipePhotoRequestSchema,
  recipeSchema,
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
})

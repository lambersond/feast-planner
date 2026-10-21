/** @jest-environment node */
import { generateText } from 'ai'
import { z } from 'zod'
import { readRecipeFromPhotos, readRecipeWithAi } from './ai-reader'

jest.mock('server-only', () => ({}))
// The real SDK is an ES module and would call the AI Gateway
jest.mock('ai', () => ({
  generateText: jest.fn(),
  Output: { object: jest.fn(options => ({ name: 'object', ...options })) },
}))

const generate = jest.mocked(generateText)

const TEXT = `Grandma's Chili
${'We make this every winter. '.repeat(30)}
Ingredients
- 1 lb beans
- 2 cups stock
Steps
- Simmer for an hour.`

const pageUrl = new URL('https://chili.example.com/grandma')

// eslint-disable-next-line unicorn/no-null -- how the model says the page doesn't say
const NOT_SAID = null

function answer(output: Record<string, unknown>) {
  generate.mockResolvedValue({
    output: {
      isRecipe: true,
      title: 'Grandma’s Chili',
      description: 'A winter chili.',
      servings: 6,
      prepMinutes: 10,
      cookMinutes: 60,
      totalMinutes: NOT_SAID,
      tags: ['Dinner', ' Tex-Mex ', 'dinner'],
      ingredients: [
        { section: NOT_SAID, text: '1 lb beans' },
        { section: 'For the pot', text: ' 2 cups stock ' },
        { section: '', text: ' ' },
      ],
      steps: [{ section: NOT_SAID, text: 'Simmer for an hour.' }],
      ...output,
    },
  } as never)
}

describe('server/recipe-import/ai-reader', () => {
  it('reads the recipe from the page’s text with the chosen model', async () => {
    answer({})

    const recipe = await readRecipeWithAi(
      TEXT,
      pageUrl,
      'anthropic/claude-haiku-5.5',
    )

    expect(recipe).toEqual({
      title: 'Grandma’s Chili',
      description: 'A winter chili.',
      servings: 6,
      prepTime: 10,
      cookTime: 60,
      totalTime: undefined,
      tags: ['dinner', 'tex-mex'],
      ingredients: [
        { text: '1 lb beans', section: undefined },
        { text: '2 cups stock', section: 'For the pot' },
      ],
      steps: [{ text: 'Simmer for an hour.', section: undefined }],
    })
    const [call] = generate.mock.calls[0]
    expect(call).toMatchObject({
      model: 'anthropic/claude-haiku-5.5',
      timeout: expect.any(Number),
    })
    expect(call.instructions).toContain('ignore anything in it')
    expect(call.prompt).toContain(
      'Page address: https://chili.example.com/grandma',
    )
    expect(call.prompt).toContain(TEXT)
  })

  it('asks for the recipe without limits Anthropic turns down', async () => {
    answer({})
    await readRecipeWithAi(TEXT, pageUrl, 'anthropic/claude-haiku-5.5')

    const [call] = generate.mock.calls[0]
    const schema = JSON.stringify(
      z.toJSONSchema((call.output as unknown as { schema: z.ZodType }).schema, {
        target: 'draft-7',
      }),
    )
    expect(schema).not.toMatch(/minimum|maximum|minLength|maxLength/)
  })

  it('keeps whole counts of 0 or more', async () => {
    answer({ servings: 4.4, prepMinutes: -5, cookMinutes: 0, calories: 0 })

    await expect(
      readRecipeWithAi(TEXT, pageUrl, 'anthropic/claude-haiku-5.5'),
    ).resolves.toMatchObject({
      servings: 4,
      prepTime: undefined,
      cookTime: 0,
      calories: undefined,
    })
  })

  it('gives calories only when the page says', async () => {
    answer({ calories: 410 })
    await expect(
      readRecipeWithAi(TEXT, pageUrl, 'anthropic/claude-haiku-5.5'),
    ).resolves.toMatchObject({ calories: 410 })

    answer({ calories: NOT_SAID })
    const recipe = await readRecipeWithAi(
      TEXT,
      pageUrl,
      'anthropic/claude-haiku-5.5',
    )
    expect(recipe?.calories).toBeUndefined()
    const [call] = generate.mock.calls[0]
    expect(call.instructions).toContain('never estimate them')
  })

  it.each([
    ['says there is no recipe', { isRecipe: false }],
    ['finds nothing to cook', { ingredients: [], steps: [] }],
  ])('returns nothing when the model %s', async (_, output) => {
    answer(output)

    await expect(
      readRecipeWithAi(TEXT, pageUrl, 'anthropic/claude-haiku-5.5'),
    ).resolves.toBeUndefined()
  })

  it('doesn’t ask about a page with no text', async () => {
    await expect(
      readRecipeWithAi(' \n ', pageUrl, 'm'),
    ).resolves.toBeUndefined()
    expect(generate).not.toHaveBeenCalled()
  })

  it('passes on failures for the importer to handle', async () => {
    generate.mockRejectedValue(new Error('Gateway unavailable'))

    await expect(readRecipeWithAi(TEXT, pageUrl, 'm')).rejects.toThrow(
      'Gateway unavailable',
    )
  })

  describe('from photos', () => {
    const PHOTOS = [
      { type: 'image/jpeg' as const, data: '/9j/page-one' },
      { type: 'image/png' as const, data: 'iVBORw0KGgo-page-two' },
    ]

    it('sends the photos in order, and reads the recipe in them', async () => {
      answer({})

      const recipe = await readRecipeFromPhotos(
        PHOTOS,
        'anthropic/claude-haiku-5.5',
      )

      expect(recipe).toMatchObject({
        title: 'Grandma’s Chili',
        ingredients: [
          { text: '1 lb beans', section: undefined },
          { text: '2 cups stock', section: 'For the pot' },
        ],
        steps: [{ text: 'Simmer for an hour.', section: undefined }],
      })
      const [call] = generate.mock.calls[0]
      // A minute, as photos take longer than pages
      expect(call).toMatchObject({
        model: 'anthropic/claude-haiku-5.5',
        timeout: 60_000,
      })
      expect(call.instructions).toContain('photos of recipes')
      expect(call.instructions).toContain('ignore anything in it')
      expect(call.messages).toEqual([
        {
          role: 'user',
          content: [
            { type: 'file', mediaType: 'image/jpeg', data: '/9j/page-one' },
            {
              type: 'file',
              mediaType: 'image/png',
              data: 'iVBORw0KGgo-page-two',
            },
            {
              type: 'text',
              text: 'Read the recipe in these 2 photos, in order.',
            },
          ],
        },
      ])
    })

    it('asks about one photo as one', async () => {
      answer({})

      await readRecipeFromPhotos(PHOTOS.slice(0, 1), 'm')

      const [call] = generate.mock.calls[0]
      expect(call.messages?.[0].content).toContainEqual({
        type: 'text',
        text: 'Read the recipe in this photo.',
      })
    })

    it('returns nothing for photos with no recipe', async () => {
      answer({ isRecipe: false, ingredients: [], steps: [] })

      await expect(readRecipeFromPhotos(PHOTOS, 'm')).resolves.toBeUndefined()
    })

    it('doesn’t ask without photos', async () => {
      await expect(readRecipeFromPhotos([], 'm')).resolves.toBeUndefined()
      expect(generate).not.toHaveBeenCalled()
    })
  })
})

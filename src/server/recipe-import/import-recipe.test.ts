/** @jest-environment node */
import { type FetchPage, PageFetchError } from './fetch-page'
import { type ImportOptions, importRecipe, photoImport } from './import-recipe'
import type { AiRecipe } from './ai-reader'
import type { CachedImport } from './import-cache'

const RECIPE_PAGE = `<html><head>
  <meta property="og:site_name" content="Soup Site">
  <script type="application/ld+json">${JSON.stringify({
    '@type': 'Recipe',
    name: 'Tomato Soup',
    image: 'https://soup.example.com/soup.jpg',
    totalTime: 'PT40M',
    recipeYield: '4 servings',
    recipeCategory: 'Soup',
    recipeIngredient: ['2 lbs tomatoes', 'Salt, to taste'],
    recipeInstructions: [
      { '@type': 'HowToStep', text: 'Roast the tomatoes.' },
      { '@type': 'HowToStep', text: 'Blend.' },
    ],
  })}</script>
</head></html>`

const PIN_PAGE = `<html><head>
  <meta property="og:title" content="Tomato Soup pin">
  <script type="application/json">{"pin":{"link":"https://soup.example.com/tomato"}}</script>
</head></html>`

function fakeFetch(pages: Record<string, string>): FetchPage {
  return jest.fn(async (url: string) => {
    const html = pages[url]
    if (html === undefined) throw new PageFetchError('HTTP_ERROR', `No ${url}`)
    return { html, url: new URL(url) }
  })
}

const importFrom = (
  url: string,
  pages: Record<string, string>,
  options: ImportOptions = {},
) => importRecipe(url, { fetchPage: fakeFetch(pages), ...options })

// Pages imported before, found by any of their links
function fakeCache(entries: CachedImport[] = []) {
  return {
    lookup: jest.fn(async (urls: string[]) =>
      entries.find(entry => entry.urls.some(url => urls.includes(url))),
    ),
    addUrls: jest.fn(async () => {}),
    save: jest.fn(async () => {}),
  }
}

const BLOG_PAGE = `<html><head>
  <title>Grandma's Chili | Chili Blog</title>
  <meta property="og:image" content="https://chili.example.com/chili.jpg">
</head><body><p>Beans, stock, an hour.</p></body></html>`

const AI_CHILI: AiRecipe = {
  title: 'Grandma’s Chili',
  description: 'A winter chili.',
  servings: 6,
  calories: 410,
  prepTime: 10,
  cookTime: 60,
  totalTime: undefined,
  tags: ['dinner'],
  ingredients: [{ text: '1 lb beans' }, { text: '2 cups stock' }],
  steps: [{ text: 'Simmer for an hour.' }],
}

const AI_WARNING =
  'This recipe was read from the page by AI. Check the ingredients and steps before you save it.'

const SOUP_DRAFT = {
  title: 'Tomato Soup',
  description: '',
  sourceUrl: 'https://soup.example.com/tomato',
  sourceName: 'Soup Site',
  imageUrl: 'https://soup.example.com/soup.jpg',
  prepTime: 0,
  cookTime: 0,
  totalTime: 40,
  servings: 4,
  tags: ['soup'],
  ingredients: [
    { quantity: '2 lbs', name: 'tomatoes' },
    { quantity: '', name: 'Salt, to taste' },
  ],
  steps: [{ text: 'Roast the tomatoes.' }, { text: 'Blend.' }],
  public: false,
}

const keptSoup = (method: CachedImport['method'] = 'markup'): CachedImport => ({
  id: 3,
  urls: ['https://soup.example.com/tomato'],
  recipe: SOUP_DRAFT,
  method,
})

describe('server/recipe-import/import-recipe', () => {
  it('turns a recipe page into an editable draft', async () => {
    const result = await importFrom('https://soup.example.com/tomato', {
      'https://soup.example.com/tomato': RECIPE_PAGE,
    })

    expect(result).toEqual({
      ok: true,
      found: true,
      warnings: [],
      recipe: {
        title: 'Tomato Soup',
        description: '',
        sourceUrl: 'https://soup.example.com/tomato',
        sourceName: 'Soup Site',
        imageUrl: 'https://soup.example.com/soup.jpg',
        prepTime: 0,
        cookTime: 0,
        totalTime: 40,
        servings: 4,
        calories: 0,
        tags: ['soup'],
        ingredients: [
          { quantity: '2 lbs', name: 'tomatoes', section: undefined },
          { quantity: '', name: 'Salt, to taste', section: undefined },
        ],
        steps: [
          { text: 'Roast the tomatoes.', section: undefined },
          { text: 'Blend.', section: undefined },
        ],
        public: false,
      },
    })
  })

  it('follows a Pinterest pin to the recipe it links to', async () => {
    const result = await importFrom('https://www.pinterest.com/pin/1/', {
      'https://www.pinterest.com/pin/1/': PIN_PAGE,
      'https://soup.example.com/tomato': RECIPE_PAGE,
    })

    expect(result).toMatchObject({
      ok: true,
      found: true,
      recipe: {
        title: 'Tomato Soup',
        sourceUrl: 'https://soup.example.com/tomato',
      },
      warnings: [
        'Imported from the original recipe on soup.example.com, which this pin links to.',
      ],
    })
  })

  it('keeps what the pin has when its link cannot be read', async () => {
    const readWithAi = jest.fn()
    const result = await importFrom(
      'https://www.pinterest.com/pin/1/',
      { 'https://www.pinterest.com/pin/1/': PIN_PAGE },
      { readWithAi },
    )

    expect(result).toMatchObject({
      ok: true,
      found: false,
      recipe: { title: 'Tomato Soup pin' },
    })
    expect(result.ok && result.warnings[0]).toMatch(
      /^This pin links to soup\.example\.com, but that page couldn't be read/,
    )
    // The pin itself never has the recipe, so AI isn't asked to read it
    expect(readWithAi).not.toHaveBeenCalled()
  })

  it('points to the bookmarklet when the pin’s site turns the import away', async () => {
    const fetchPage = jest.fn(async (url: string) => {
      if (url !== 'https://www.pinterest.com/pin/1/') {
        throw new PageFetchError(
          'REFUSED',
          'soup.example.com blocked the import (HTTP 402).',
        )
      }
      return { html: PIN_PAGE, url: new URL(url) }
    })

    const result = await importRecipe('https://www.pinterest.com/pin/1/', {
      fetchPage,
    })

    expect(result.ok && result.warnings).toEqual([
      "This pin links to soup.example.com, but that page couldn't be read. soup.example.com blocked the import (HTTP 402).",
      'To get its ingredients and steps, open the recipe on soup.example.com and use Save to Feast Planner in your bookmarks.',
      "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below.",
    ])
  })

  it('explains when a page has no recipe details', async () => {
    const result = await importFrom('https://blog.example.com/post', {
      'https://blog.example.com/post':
        '<title>Our trip</title><meta property="og:image" content="https://blog.example.com/a.jpg">',
    })

    expect(result).toMatchObject({
      ok: true,
      found: false,
      recipe: {
        title: 'Our trip',
        imageUrl: 'https://blog.example.com/a.jpg',
        ingredients: [],
        steps: [],
      },
      warnings: [
        "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below.",
      ],
    })
  })

  it('warns about missing steps', async () => {
    const page = RECIPE_PAGE.replace(/,"recipeInstructions":\[.*?]/, '')
    const result = await importFrom('https://soup.example.com/tomato', {
      'https://soup.example.com/tomato': page,
    })

    expect(result.ok && result.warnings).toEqual([
      "We couldn't find the steps on this page. Add them below.",
    ])
  })

  it('returns fetch errors as results', async () => {
    const result = await importFrom('https://down.example.com/', {})

    expect(result).toEqual({
      ok: false,
      error: 'HTTP_ERROR',
      message: 'No https://down.example.com/',
    })
  })

  describe('with pages imported before', () => {
    it('reuses one, without reading the page again', async () => {
      const cache = fakeCache([keptSoup()])
      const fetchPage = fakeFetch({})

      const result = await importRecipe(
        'https://www.soup.example.com/tomato/?utm_source=pinterest',
        { fetchPage, cache },
      )

      expect(result).toEqual({
        ok: true,
        found: true,
        recipe: SOUP_DRAFT,
        warnings: [],
      })
      expect(fetchPage).not.toHaveBeenCalled()
    })

    it('says when the one it reuses was read by AI', async () => {
      const result = await importRecipe('https://soup.example.com/tomato', {
        fetchPage: fakeFetch({}),
        cache: fakeCache([keptSoup('ai')]),
      })

      expect(result.ok && result.warnings).toEqual([AI_WARNING])
    })

    it('reuses the page a pin links to, and remembers the pin', async () => {
      const cache = fakeCache([keptSoup()])
      const fetchPage = fakeFetch({
        'https://www.pinterest.com/pin/1/': PIN_PAGE,
      })

      const result = await importRecipe('https://www.pinterest.com/pin/1/', {
        fetchPage,
        cache,
      })

      expect(result).toMatchObject({
        ok: true,
        recipe: SOUP_DRAFT,
        warnings: [
          'Imported from the original recipe on soup.example.com, which this pin links to.',
        ],
      })
      expect(fetchPage).toHaveBeenCalledTimes(1)
      expect(cache.addUrls).toHaveBeenCalledWith(
        keptSoup(),
        expect.arrayContaining(['https://pinterest.com/pin/1']),
      )
    })

    it('keeps whole recipes for the next person, under every link', async () => {
      const cache = fakeCache()

      await importFrom(
        'https://soup.example.com/tomato?utm_medium=email',
        {
          'https://soup.example.com/tomato?utm_medium=email':
            RECIPE_PAGE.replace(
              '<head>',
              '<head><link rel="canonical" href="https://soup.example.com/soups/tomato">',
            ),
        },
        { cache },
      )

      expect(cache.save).toHaveBeenCalledWith({
        urls: [
          'https://soup.example.com/tomato',
          'https://soup.example.com/soups/tomato',
        ],
        recipe: expect.objectContaining({ title: 'Tomato Soup' }),
        method: 'markup',
      })
    })

    it('doesn’t keep a recipe that’s missing a part', async () => {
      const cache = fakeCache()
      const page = RECIPE_PAGE.replace(/,"recipeInstructions":\[.*?]/, '')

      await importFrom(
        'https://soup.example.com/tomato',
        { 'https://soup.example.com/tomato': page },
        { cache },
      )

      expect(cache.save).not.toHaveBeenCalled()
    })
  })

  describe('with AI', () => {
    it('reads a page without recipe markup', async () => {
      const cache = fakeCache()
      const readWithAi = jest.fn().mockResolvedValue({ recipe: AI_CHILI })

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { cache, readWithAi },
      )

      expect(result).toMatchObject({
        ok: true,
        found: true,
        warnings: [AI_WARNING],
        recipe: {
          title: 'Grandma’s Chili',
          description: 'A winter chili.',
          imageUrl: 'https://chili.example.com/chili.jpg',
          servings: 6,
          calories: 410,
          totalTime: 70,
          ingredients: [
            { quantity: '1 lb', name: 'beans' },
            { quantity: '2 cups', name: 'stock' },
          ],
          steps: [{ text: 'Simmer for an hour.' }],
        },
      })
      expect(readWithAi).toHaveBeenCalledWith(
        BLOG_PAGE,
        new URL('https://chili.example.com/grandma'),
      )
      expect(cache.save).toHaveBeenCalledWith(
        expect.objectContaining({ method: 'ai' }),
      )
    })

    it('leaves out calories more than a serving could have', async () => {
      const readWithAi = jest.fn().mockResolvedValue({
        recipe: { ...AI_CHILI, calories: 12_000 },
      })

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { readWithAi },
      )

      expect(result).toMatchObject({ ok: true, recipe: { calories: 0 } })
    })

    it('only fills in what the markup leaves out', async () => {
      const page = RECIPE_PAGE.replace(/,"recipeInstructions":\[.*?]/, '')
      const readWithAi = jest.fn().mockResolvedValue({ recipe: AI_CHILI })

      const result = await importFrom(
        'https://soup.example.com/tomato',
        { 'https://soup.example.com/tomato': page },
        { readWithAi },
      )

      expect(result).toMatchObject({
        ok: true,
        recipe: {
          title: 'Tomato Soup',
          servings: 4,
          tags: ['soup'],
          ingredients: [
            { quantity: '2 lbs', name: 'tomatoes' },
            { quantity: '', name: 'Salt, to taste' },
          ],
          steps: [{ text: 'Simmer for an hour.' }],
        },
        warnings: [AI_WARNING],
      })
    })

    it('reuses a page imported through another link instead', async () => {
      const page = RECIPE_PAGE.replace(
        /,"recipeInstructions":\[.*?]/,
        '',
      ).replace(
        '<head>',
        '<head><link rel="canonical" href="https://soup.example.com/tomato">',
      )
      const readWithAi = jest.fn()

      const result = await importFrom(
        'https://soup.example.com/tomato-soup-recipe',
        { 'https://soup.example.com/tomato-soup-recipe': page },
        { cache: fakeCache([keptSoup('ai')]), readWithAi },
      )

      expect(result).toMatchObject({ ok: true, recipe: SOUP_DRAFT })
      expect(readWithAi).not.toHaveBeenCalled()
    })

    it('passes on why AI didn’t read the page', async () => {
      const cache = fakeCache()
      const readWithAi = jest
        .fn()
        .mockResolvedValue({ warning: 'You’ve reached today’s limit.' })

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { cache, readWithAi },
      )

      expect(result).toMatchObject({
        ok: true,
        found: false,
        recipe: { title: "Grandma's Chili | Chili Blog", ingredients: [] },
        warnings: [
          'You’ve reached today’s limit.',
          "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below.",
        ],
      })
      expect(cache.save).not.toHaveBeenCalled()
    })

    it('isn’t asked when the markup has the whole recipe', async () => {
      const readWithAi = jest.fn()

      await importFrom(
        'https://soup.example.com/tomato',
        { 'https://soup.example.com/tomato': RECIPE_PAGE },
        { readWithAi },
      )

      expect(readWithAi).not.toHaveBeenCalled()
    })
  })

  describe('photoImport', () => {
    const READ: AiRecipe = {
      title: 'Nana’s Scones',
      description: '',
      servings: 8,
      prepTime: 15,
      tags: ['baking'],
      ingredients: [{ text: '2 cups flour' }, { text: '1 cup cream' }],
      steps: [{ text: 'Bake at 425°F.' }],
    }

    it('makes a private draft with no link or picture, to check', () => {
      expect(photoImport(READ)).toEqual({
        ok: true,
        found: true,
        warnings: [
          'This recipe was read from your photo by AI. Check the ingredients and steps before you save it.',
        ],
        recipe: expect.objectContaining({
          title: 'Nana’s Scones',
          sourceUrl: '',
          sourceName: '',
          imageUrl: '',
          servings: 8,
          prepTime: 15,
          cookTime: 0,
          public: false,
          ingredients: [
            { quantity: '2 cups', name: 'flour', section: undefined },
            { quantity: '1 cup', name: 'cream', section: undefined },
          ],
          steps: [{ text: 'Bake at 425°F.', section: undefined }],
        }),
      })
    })

    it('says what it couldn’t find', () => {
      const result = photoImport({ ...READ, steps: [] })

      expect(result.ok && result.warnings).toContain(
        "We couldn't find the steps in the photo. Add them below.",
      )
    })
  })
})

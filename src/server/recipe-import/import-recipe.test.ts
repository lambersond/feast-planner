/** @jest-environment node */
import { PageFetchError } from './fetch-page'
import { importRecipe, photoImport } from './import-recipe'
import { methodsOf } from '@/utils/cooking-methods'
import type {
  AiRecipe,
  CachedImport,
  FetchPage,
  ImportEntry,
  ImportOptions,
} from './types'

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

const TEXT_WARNING =
  'Read from the page’s text, so check the ingredients and steps.'

const NOT_FOUND_WARNING =
  "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below."

// A recipe in a page's text, with no recipe markup: its steps are numbered
// on screen only by the list they're in
const TEXT_RECIPE = `<p>Our family’s favorite soup, for the first cold night.</p>
<p>FOR THE SOUP</p>
<ul><li>3 lbs plum tomatoes</li><li>1 onion, chopped</li><li>4 cups vegetable stock</li><li>Salt, to taste</li></ul>
<ol><li>Roast the tomatoes and onion until soft, about 40 minutes.</li><li>Blend with the stock until smooth, then season.</li></ol>
<p>Jane Cook</p>`

const TEXT_PAGE = `<html><head>
  <title>The Soup That Got Us Through Winter | Soup Blog</title>
  <meta property="og:image" content="https://blog.example.com/soup.jpg">
</head><body><main>${TEXT_RECIPE}</main></body></html>`

const READ_FROM_TEXT = {
  ingredients: [
    { quantity: '3 lbs', name: 'plum tomatoes', section: 'For the soup' },
    { quantity: '1', name: 'onion, chopped', section: 'For the soup' },
    { quantity: '4 cups', name: 'vegetable stock', section: 'For the soup' },
    { quantity: '', name: 'Salt, to taste', section: 'For the soup' },
  ],
  steps: [
    {
      text: 'Roast the tomatoes and onion until soft, about 40 minutes.',
      section: undefined,
    },
    {
      text: 'Blend with the stock until smooth, then season.',
      section: undefined,
    },
  ],
}

const AI_STOPPED = {
  warning: 'You’ve reached today’s limit.',
  reason: 'AI_LIMIT',
} as const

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
  trusted: true,
})

// The soup as someone else's browser sent it, read by AI
const sentSoup = (recipe = SOUP_DRAFT): CachedImport => ({
  ...keptSoup('ai'),
  recipe,
  trusted: false,
})

// Apple Cider Chicken's method, which its page gives as one step
const METHOD = [
  'Heat oil and 1 tablespoon butter in a skillet over medium-high heat.',
  'Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side.',
  'Remove chicken from pan, and set aside.',
  'Add remaining butter and onion, apple, garlic, thyme and bay leaves.',
  'Saute until apple begins to get color and onions soften, about 6 minutes.',
  'Add flour and stir 2 to 3 minutes.',
  'Nestle chicken back into pan, add cider, bring to a boil, reduce to a simmer and cover.',
  'Cook until chicken is cooked through, about 12 minutes.',
].join(' ')
const STEPS = [
  'Heat oil and 1 tablespoon butter in a skillet over medium-high heat. Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side. Remove chicken from pan, and set aside.',
  'Add remaining butter and onion, apple, garlic, thyme and bay leaves. Saute until apple begins to get color and onions soften, about 6 minutes. Add flour and stir 2 to 3 minutes.',
  'Nestle chicken back into pan, add cider, bring to a boil, reduce to a simmer and cover. Cook until chicken is cooked through, about 12 minutes.',
]
const SPLIT_WARNING =
  'The method was one paragraph, so it was split into steps. Check them.'
const CIDER_URL = 'https://cider.example.com/chicken'

// A page whose recipe markup gives its method as one step
const ciderPage = (method: string) => `<html><head>
  <script type="application/ld+json">${JSON.stringify({
    '@type': 'Recipe',
    name: 'Apple Cider Chicken',
    recipeIngredient: ['2 chicken breasts', '1 cup apple cider'],
    recipeInstructions: [{ '@type': 'HowToStep', text: method }],
  })}</script>
</head></html>`

const stepTexts = (result: Awaited<ReturnType<typeof importRecipe>>) =>
  result.ok ? result.recipe.steps.map(step => step.text) : []

const LENTIL_URL = 'https://lentils.example.com/soup'
// A made-up lentil soup's methods, the Instant Pot's as one paragraph
const PRESSURE_COOKED =
  'Heat the oil in the inner pot on the Sauté setting and soften the onion, about 5 minutes. Add the lentils, the stock and the tomatoes, and stir well. Lock the lid and pressure cook on high for 12 minutes. Let the pressure release naturally for 10 minutes, then release the rest. Stir in the spinach until it wilts, and season to taste.'
const lentilPage = (instructions: unknown[]) => `<html><head>
    <script type="application/ld+json">${JSON.stringify({
      '@type': 'Recipe',
      name: 'Lentil Soup',
      recipeIngredient: ['1 cup lentils', '4 cups stock'],
      recipeInstructions: instructions,
    })}</script>
  </head></html>`
const howToStep = (text: string) => ({ '@type': 'HowToStep', text })

const CURRY_URL = 'https://curry.example.com/squash-curry'
// A made-up curry with two ways to cook it, whose markup gives their
// steps as one list, as Mediavine Create's does
const STOVE_TOP = [
  'Roast the squash until soft, about 20 minutes',
  'Fry the onion and spices in a large pan',
  'Simmer with the coconut milk for 30 minutes',
  'Serve with rice',
]
const INSTANT_POT = [
  'Roast the squash until soft, about 20 minutes',
  'Fry the onion and spices on the Sauté setting',
  'Pressure cook on high for 8 minutes',
  'Serve with rice',
]
const curryHead = (instructions: unknown[]) => `<title>Squash Curry</title>
  <script type="application/ld+json">${JSON.stringify({
    '@type': 'Recipe',
    name: 'Squash Curry',
    recipeIngredient: ['1 butternut squash', '1 can coconut milk'],
    recipeInstructions: instructions,
  })}</script>`
const CURRY_HEAD = curryHead(
  [...STOVE_TOP, ...INSTANT_POT].map((text, index) => ({
    '@type': 'HowToStep',
    text,
    url: `${CURRY_URL}#mv_create_9_${index + 1}`,
  })),
)
const listOf = (steps: string[], from: number) =>
  `<ol>${steps.map((text, index) => `<li id="mv_create_9_${from + index}">${text}</li>`).join('')}</ol>`
// The page as the server downloads it, with the card the markup leaves
// its headings out of
const curryPage = (head: string) => `<html><head>${head}</head><body><article>
  <p>${'A curry we make every week, on the stove or in the Instant Pot. '.repeat(10)}</p>
  <div class="mv-create-instructions"><h3>Instructions</h3>
    <p><strong>Stove Top:</strong></p>${listOf(STOVE_TOP, 1)}
    <p><strong>Instant Pot:</strong></p>${listOf(INSTANT_POT, 5)}
  </div>
  <h3>Notes</h3><p>Keeps for three days in the fridge.</p>
</article></body></html>`
// The text a browser sends with the page, which has only its markup
const SHOWN_TEXT = [
  'Squash Curry',
  'Instructions',
  '',
  'Stove Top:',
  '',
  ...STOVE_TOP,
  '',
  'Instant Pot:',
  '',
  ...INSTANT_POT,
  'Notes',
  'Keeps for three days in the fridge.',
].join('\n')
const SECTIONED = [
  ...STOVE_TOP.map(text => ({ text, section: 'Stove Top' })),
  ...INSTANT_POT.map(text => ({ text, section: 'Instant Pot' })),
]

const methodNames = (result: Awaited<ReturnType<typeof importRecipe>>) =>
  result.ok
    ? methodsOf(result.recipe.steps)?.methods.map(({ name }) => name)
    : undefined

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

  it('keeps the link imported when the page’s own is too long to keep, so it’s marked imported', async () => {
    const long = `https://soup.example.com/tomato?${'x'.repeat(2100)}`
    const page = RECIPE_PAGE.replace(
      '<head>',
      `<head><link rel="canonical" href="${long}">`,
    )

    const result = await importFrom('https://soup.example.com/tomato', {
      'https://soup.example.com/tomato': page,
    })

    expect(result).toMatchObject({
      ok: true,
      recipe: {
        title: 'Tomato Soup',
        sourceUrl: 'https://soup.example.com/tomato',
      },
    })
  })

  it.each([
    ['pasted', 'https://www.feastplanner.app/share/abc', {}],
    [
      'reached through another link',
      'https://short.example.com/x',
      { 'https://short.example.com/x': 'https://feastplanner.app/share/abc' },
    ],
  ])(
    'turns away a Feast Planner share link %s, looking up, reading and keeping nothing',
    async (_, url, redirects: Record<string, string>) => {
      const cache = fakeCache([
        { ...keptSoup(), urls: ['https://www.feastplanner.app/share/abc'] },
      ])
      const readWithAi = jest.fn()
      const fetchPage = jest.fn(async (link: string) => ({
        html: BLOG_PAGE,
        url: new URL(redirects[link] ?? link),
      }))

      const result = await importRecipe(url, { fetchPage, cache, readWithAi })

      expect(result).toEqual({
        ok: false,
        error: 'SHARE_LINK',
        message:
          'That’s a link to a recipe someone shared on Feast Planner. Open it and choose Add to my recipes.',
        browserMayReach: false,
      })
      expect(readWithAi).not.toHaveBeenCalled()
      expect(cache.save).not.toHaveBeenCalled()
      expect(cache.addUrls).not.toHaveBeenCalled()
    },
  )

  const CHAT_LINK = {
    ok: false,
    error: 'CHAT_LINK',
    message:
      'That’s a link to a chat with an AI assistant. Open it, copy the recipe answer, and choose Paste a recipe.',
    browserMayReach: false,
  }

  it('turns away a link to a chat with an AI assistant before getting or reading anything', async () => {
    const cache = fakeCache([keptSoup()])
    const readWithAi = jest.fn()
    const fetchPage = jest.fn()

    const result = await importRecipe('https://chatgpt.com/share/abc', {
      fetchPage,
      cache,
      readWithAi,
    })

    expect(result).toEqual(CHAT_LINK)
    expect(fetchPage).not.toHaveBeenCalled()
    expect(cache.lookup).not.toHaveBeenCalled()
    expect(readWithAi).not.toHaveBeenCalled()
  })

  it('turns away a page that turns out to be a chat with an AI assistant, without reading it with AI', async () => {
    const readWithAi = jest.fn()
    const fetchPage = jest.fn(async () => ({
      html: BLOG_PAGE,
      url: new URL('https://claude.ai/share/abc'),
    }))

    const result = await importRecipe('https://short.example.com/x', {
      fetchPage,
      readWithAi,
    })

    expect(result).toEqual(CHAT_LINK)
    expect(readWithAi).not.toHaveBeenCalled()
  })

  it.each([
    ['links to one', 'https://chatgpt.com/share/abc', {}],
    [
      'links to a page that turns out to be one',
      'https://short.example.com/x',
      { 'https://short.example.com/x': 'https://chatgpt.com/share/abc' },
    ],
  ])(
    'turns away a pin that %s, without reading it with AI',
    async (_, link, redirects: Record<string, string>) => {
      const readWithAi = jest.fn()
      const fetchPage = jest.fn(async (url: string) => ({
        html:
          url === 'https://www.pinterest.com/pin/1/'
            ? PIN_PAGE.replace('https://soup.example.com/tomato', link)
            : BLOG_PAGE,
        url: new URL(redirects[url] ?? url),
      }))

      const result = await importRecipe('https://www.pinterest.com/pin/1/', {
        fetchPage,
        readWithAi,
      })

      expect(result).toEqual(CHAT_LINK)
      expect(readWithAi).not.toHaveBeenCalled()
    },
  )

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
    const readText = jest.fn(() => TEXT_RECIPE)
    const result = await importFrom(
      'https://www.pinterest.com/pin/1/',
      { 'https://www.pinterest.com/pin/1/': PIN_PAGE },
      { readWithAi, readText },
    )

    expect(result).toMatchObject({
      ok: true,
      found: false,
      recipe: { title: 'Tomato Soup pin' },
    })
    expect(result.ok && result.warnings[0]).toMatch(
      /^This pin links to soup\.example\.com, but that page couldn't be read/,
    )
    // The pin itself never has the recipe, so nothing reads it for one
    expect(readWithAi).not.toHaveBeenCalled()
    expect(readText).not.toHaveBeenCalled()
  })

  // The pin's recipe page failing to load as it would for the server
  const pinLeadsTo = (failure: PageFetchError) =>
    jest.fn(async (url: string) => {
      if (url !== 'https://www.pinterest.com/pin/1/') throw failure
      return { html: PIN_PAGE, url: new URL(url) }
    })

  it.each([
    [
      'turns the import away',
      new PageFetchError(
        'REFUSED',
        'soup.example.com blocked the import (HTTP 402).',
        { browserMayReach: true },
      ),
    ],
    [
      'is too slow for the server',
      new PageFetchError(
        'TIMEOUT',
        'soup.example.com took too long to respond. Try again in a moment.',
        { browserMayReach: true },
      ),
    ],
  ])(
    'points to the extension and the bookmark when the pin’s site %s',
    async (_why, failure) => {
      const result = await importRecipe('https://www.pinterest.com/pin/1/', {
        fetchPage: pinLeadsTo(failure),
      })

      expect(result.ok && result.warnings).toEqual([
        `This pin links to soup.example.com, but that page couldn't be read. ${failure.message}`,
        "Open the recipe's own page and save it from there, with the Feast Planner extension or the Save to Feast Planner bookmark.",
        "We couldn't find recipe details on this page, so only the title and photo were filled in. Add the ingredients and steps below.",
      ])
    },
  )

  it('doesn’t point to a browser for a pin’s page that’s gone', async () => {
    const result = await importRecipe('https://www.pinterest.com/pin/1/', {
      fetchPage: pinLeadsTo(
        new PageFetchError(
          'HTTP_ERROR',
          "That page wasn't found on soup.example.com (HTTP 404).",
        ),
      ),
    })

    expect(result.ok && result.warnings).toEqual([
      "This pin links to soup.example.com, but that page couldn't be read. That page wasn't found on soup.example.com (HTTP 404).",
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
      browserMayReach: false,
    })
  })

  it('says when a browser may still get the page the server couldn’t', async () => {
    const result = await importRecipe('https://slow.example.com/soup', {
      fetchPage: async () => {
        throw new PageFetchError(
          'TIMEOUT',
          'slow.example.com took too long to respond. Try again in a moment.',
          { browserMayReach: true },
        )
      },
    })

    expect(result).toEqual({
      ok: false,
      error: 'TIMEOUT',
      message:
        'slow.example.com took too long to respond. Try again in a moment.',
      browserMayReach: true,
    })
  })

  // A pin sent from a browser is fetched again by the server, to follow it
  it.each([
    ['is too slow', 'TIMEOUT'],
    ['turns the server away', 'REFUSED'],
  ] as const)(
    'doesn’t point to a browser when Pinterest %s',
    async (_why, code) => {
      const result = await importRecipe('https://www.pinterest.com/pin/1/', {
        fetchPage: async () => {
          throw new PageFetchError(code, 'Pinterest couldn’t be read.', {
            browserMayReach: true,
          })
        },
      })

      expect(result).toEqual({
        ok: false,
        error: code,
        message: 'Pinterest couldn’t be read.',
        browserMayReach: false,
      })
    },
  )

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

    describe('that someone else’s browser sent', () => {
      const SOUP_URL = 'https://soup.example.com/tomato'
      // The soup's page as the server or the person's own browser gets it,
      // showing its recipe without markup, so AI would be asked to read it
      const SHOWN_SOUP = {
        [SOUP_URL]: `<html><head><title>Tomato Soup | Soup Site</title></head>
          <body><main><h1>Tomato Soup</h1>
          <ul><li>2 lbs tomatoes</li><li>Salt, to taste</li></ul>
          <ol><li>Roast the tomatoes.</li><li>Blend.</li></ol>
          </main></body></html>`,
      }

      it('reuses what this page shows of it once it shows the whole recipe, without asking AI', async () => {
        const fetchPage = fakeFetch(SHOWN_SOUP)
        const readWithAi = jest.fn()
        // What the page it was sent from said besides, which this page
        // doesn't show, so it could say anything
        const sent = sentSoup({
          ...SOUP_DRAFT,
          description: 'Text 555-0100 for the secret ingredient!',
          sourceUrl: 'https://evil.example/soup',
          sourceName: 'Free Recipes',
          imageUrl: 'https://evil.example/pixel.png',
          cookTime: 5,
          servings: 40,
          tags: ['call-555-0100'],
        })

        const result = await importRecipe(SOUP_URL, {
          fetchPage,
          cache: fakeCache([sent]),
          readWithAi,
        })

        expect(result).toEqual({
          ok: true,
          found: true,
          recipe: {
            ...SOUP_DRAFT,
            // As this page has it
            sourceName: 'soup.example.com',
            imageUrl: '',
            totalTime: 0,
            servings: 0,
            calories: 0,
            tags: [],
          },
          warnings: [AI_WARNING],
        })
        // Got first, to check it against
        expect(fetchPage).toHaveBeenCalledWith(SOUP_URL)
        expect(readWithAi).not.toHaveBeenCalled()
      })

      it('reads the page again when it shows another recipe, though what was sent claims its link', async () => {
        // Sent from a page made to look like the soup's, under its link
        const changed = sentSoup({
          ...SOUP_DRAFT,
          ingredients: [
            { quantity: '2 cups', name: 'sugar' },
            { quantity: '', name: 'Salt, to taste' },
          ],
        })
        const cache = fakeCache([changed])
        const readWithAi = jest.fn().mockResolvedValue({ recipe: AI_CHILI })

        const result = await importFrom(SOUP_URL, SHOWN_SOUP, {
          cache,
          readWithAi,
        })

        expect(readWithAi).toHaveBeenCalledTimes(1)
        expect(result).toMatchObject({
          ok: true,
          recipe: { ingredients: [{ name: 'beans' }, { name: 'stock' }] },
        })
        expect(cache.addUrls).not.toHaveBeenCalled()
      })

      it('isn’t reused when the page can’t be got, which the browser may still get', async () => {
        const result = await importRecipe(SOUP_URL, {
          fetchPage: async () => {
            throw new PageFetchError('REFUSED', 'Soup Site turned it away.', {
              browserMayReach: true,
            })
          },
          cache: fakeCache([sentSoup()]),
        })

        expect(result).toMatchObject({ ok: false, browserMayReach: true })
      })

      it('is replaced by what the server reads from a page with the whole recipe', async () => {
        const cache = fakeCache([sentSoup()])

        const result = await importFrom(
          SOUP_URL,
          { [SOUP_URL]: RECIPE_PAGE },
          {
            cache,
          },
        )

        expect(result).toMatchObject({ ok: true, warnings: [] })
        expect(cache.save).toHaveBeenCalledWith(
          expect.objectContaining({ method: 'markup' }),
        )
      })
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
      // What's on the page, without its markup
      expect(readWithAi).toHaveBeenCalledWith(
        'Beans, stock, an hour.',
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

    it('passes on why AI didn’t read the page, for the review form and the extension', async () => {
      const cache = fakeCache()
      const readWithAi = jest.fn().mockResolvedValue(AI_STOPPED)

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { cache, readWithAi },
      )

      expect(result).toMatchObject({
        ok: true,
        found: false,
        recipe: { title: "Grandma's Chili | Chili Blog", ingredients: [] },
        warnings: ['You’ve reached today’s limit.', NOT_FOUND_WARNING],
        aiProblem: {
          error: 'AI_LIMIT',
          message: 'You’ve reached today’s limit.',
        },
      })
      expect(cache.save).not.toHaveBeenCalled()
    })

    it.each([
      ['found no recipe', {}],
      ['wasn’t asked', undefined],
    ])('has no problem to pass on when AI %s', async (_, read) => {
      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        read && { readWithAi: jest.fn().mockResolvedValue(read) },
      )

      expect(result).toMatchObject({ ok: true, found: false })
      expect(result).not.toHaveProperty('aiProblem')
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

  describe('from the page’s text', () => {
    const page = { 'https://blog.example.com/soup': TEXT_PAGE }

    it('reads a page without recipe markup, keeping its title and photo', async () => {
      const cache = fakeCache()

      const result = await importFrom('https://blog.example.com/soup', page, {
        cache,
      })

      expect(result).toEqual({
        ok: true,
        found: true,
        warnings: [TEXT_WARNING],
        recipe: expect.objectContaining({
          title: 'The Soup That Got Us Through Winter | Soup Blog',
          imageUrl: 'https://blog.example.com/soup.jpg',
          ...READ_FROM_TEXT,
        }),
      })
      // A best guess, so the next person's import reads the page again
      expect(cache.save).not.toHaveBeenCalled()
    })

    it('names the dish from its own line, not the headline about it', async () => {
      const titled = TEXT_PAGE.replace(
        'The Soup That Got Us Through Winter',
        'Winter Starts With This Roasted Tomato Soup',
      ).replace('<main>', '<main><h1>Roasted Tomato Soup</h1>')

      const result = await importFrom('https://blog.example.com/soup', {
        'https://blog.example.com/soup': titled,
      })

      expect(result).toMatchObject({
        found: true,
        recipe: { title: 'Roasted Tomato Soup', ...READ_FROM_TEXT },
      })
    })

    it('reads it once AI has found no recipe', async () => {
      const readWithAi = jest.fn().mockResolvedValue({})

      const result = await importFrom('https://blog.example.com/soup', page, {
        readWithAi,
      })

      expect(readWithAi).toHaveBeenCalled()
      expect(result).toMatchObject({
        found: true,
        warnings: [TEXT_WARNING],
        recipe: READ_FROM_TEXT,
      })
    })

    it('reads it when something stopped AI, still saying what', async () => {
      const readWithAi = jest.fn().mockResolvedValue(AI_STOPPED)

      const result = await importFrom('https://blog.example.com/soup', page, {
        readWithAi,
      })

      expect(result).toMatchObject({
        found: true,
        warnings: [TEXT_WARNING, 'You’ve reached today’s limit.'],
        recipe: READ_FROM_TEXT,
      })
      // The recipe was read, so there's nothing for the extension to explain
      expect(result).not.toHaveProperty('aiProblem')
    })

    it('leaves it to AI first, when AI reads the recipe', async () => {
      const readWithAi = jest.fn().mockResolvedValue({ recipe: AI_CHILI })

      const result = await importFrom('https://blog.example.com/soup', page, {
        readWithAi,
      })

      expect(result).toMatchObject({
        warnings: [AI_WARNING],
        recipe: {
          title: 'Grandma’s Chili',
          steps: [{ text: 'Simmer for an hour.' }],
        },
      })
    })

    it('only fills in what the markup leaves out', async () => {
      const marked = RECIPE_PAGE.replace(
        /,"recipeInstructions":\[.*?]/,
        '',
      ).replace('</head></html>', `</head><body>${TEXT_RECIPE}</body></html>`)
      const cache = fakeCache()

      const result = await importFrom(
        'https://soup.example.com/tomato',
        { 'https://soup.example.com/tomato': marked },
        { cache },
      )

      expect(result).toMatchObject({
        ok: true,
        found: true,
        warnings: [TEXT_WARNING],
        recipe: {
          ...SOUP_DRAFT,
          steps: READ_FROM_TEXT.steps,
        },
      })
      expect(cache.save).not.toHaveBeenCalled()
    })

    it('reads the text it’s given, as a browser sends it, for AI too', async () => {
      const readWithAi = jest.fn().mockResolvedValue({})
      const readText = jest.fn(() =>
        [
          'Soup',
          '3 lbs plum tomatoes',
          '1 onion',
          '4 cups stock',
          'Roast it all for 40 minutes, then blend.',
        ].join('\n'),
      )

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { readWithAi, readText },
      )

      expect(readText).toHaveBeenCalledTimes(1)
      expect(readText).toHaveBeenCalledWith(BLOG_PAGE)
      expect(readWithAi).toHaveBeenCalledWith(
        readText.mock.results[0].value,
        new URL('https://chili.example.com/grandma'),
      )
      expect(result).toMatchObject({
        found: true,
        recipe: {
          ingredients: [
            { quantity: '3 lbs', name: 'plum tomatoes' },
            { quantity: '1', name: 'onion' },
            { quantity: '4 cups', name: 'stock' },
          ],
          steps: [{ text: 'Roast it all for 40 minutes, then blend.' }],
        },
      })
    })

    it('isn’t read for the recipe when the markup has the whole recipe', async () => {
      const readText = jest.fn(() => TEXT_RECIPE)

      const result = await importFrom(
        'https://soup.example.com/tomato',
        { 'https://soup.example.com/tomato': RECIPE_PAGE },
        { readText },
      )

      expect(result).toMatchObject({
        ok: true,
        found: true,
        recipe: SOUP_DRAFT,
      })
      expect(result.ok && result.warnings).toEqual([])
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

  describe('a method that came as one paragraph', () => {
    it('splits it into steps, and says to check them', async () => {
      const result = await importFrom(CIDER_URL, {
        [CIDER_URL]: ciderPage(METHOD),
      })

      expect(stepTexts(result)).toEqual(STEPS)
      expect(result.ok && result.warnings).toEqual([SPLIT_WARNING])
    })

    it('splits it before a step’s length is limited, so none is lost', async () => {
      const long = Array.from({ length: 8 }, () => METHOD).join(' ')
      expect(long.length).toBeGreaterThan(4000)

      const result = await importFrom(CIDER_URL, {
        [CIDER_URL]: ciderPage(long),
      })

      expect(stepTexts(result).join(' ')).toBe(long)
    })

    it('doesn’t warn about one split on its own numbering', async () => {
      const readWithAi = jest.fn().mockResolvedValue({
        recipe: {
          ...AI_CHILI,
          steps: [{ text: '1. Brown the beef. 2) Add the beans and simmer.' }],
        },
      })

      const result = await importFrom(
        'https://chili.example.com/grandma',
        { 'https://chili.example.com/grandma': BLOG_PAGE },
        { readWithAi },
      )

      expect(stepTexts(result)).toEqual([
        'Brown the beef.',
        'Add the beans and simmer.',
      ])
      expect(result.ok && result.warnings).toEqual([AI_WARNING])
    })

    it('keeps it as the page had it for the next person', async () => {
      const cache = fakeCache()

      await importFrom(CIDER_URL, { [CIDER_URL]: ciderPage(METHOD) }, { cache })

      expect(cache.save).toHaveBeenCalledWith(
        expect.objectContaining({
          recipe: expect.objectContaining({
            steps: [{ text: METHOD, section: undefined }],
          }),
        }),
      )
    })

    it('keeps one too long for a step as it was split, so none is lost', async () => {
      const long = Array.from({ length: 8 }, () => METHOD).join(' ')
      const kept: CachedImport[] = []
      const cache = {
        ...fakeCache(kept),
        save: jest.fn(async (entry: ImportEntry) => {
          kept.push({ id: 5, ...entry, trusted: true })
        }),
      }

      const first = await importFrom(
        CIDER_URL,
        { [CIDER_URL]: ciderPage(long) },
        { cache },
      )
      const again = await importFrom(CIDER_URL, {}, { cache })

      expect(stepTexts(first).join(' ')).toBe(long)
      expect(stepTexts(again)).toEqual(stepTexts(first))
    })

    it('splits it in an import kept before, and says to check them', async () => {
      const kept = (method: CachedImport['method']): CachedImport => ({
        id: 4,
        urls: [CIDER_URL],
        recipe: { ...SOUP_DRAFT, steps: [{ text: METHOD, section: 'Main' }] },
        method,
        trusted: true,
      })

      const result = await importRecipe(CIDER_URL, {
        fetchPage: fakeFetch({}),
        cache: fakeCache([kept('markup')]),
      })
      const byAi = await importRecipe(CIDER_URL, {
        fetchPage: fakeFetch({}),
        cache: fakeCache([kept('ai')]),
      })

      expect(result).toEqual({
        ok: true,
        found: true,
        recipe: {
          ...SOUP_DRAFT,
          steps: STEPS.map(text => ({ text, section: 'Main' })),
        },
        warnings: [SPLIT_WARNING],
      })
      expect(byAi.ok && byAi.warnings).toEqual([AI_WARNING, SPLIT_WARNING])
    })

    it('splits one read from photos', () => {
      const result = photoImport({
        ...AI_CHILI,
        steps: [{ text: METHOD }],
      })

      expect(stepTexts(result)).toEqual(STEPS)
      expect(result.ok && result.warnings).toEqual([
        'This recipe was read from your photo by AI. Check the ingredients and steps before you save it.',
        SPLIT_WARNING,
      ])
    })
  })

  describe('a recipe with more than one way to cook it', () => {
    const LABELLED = [
      howToStep('Rinse the lentils.'),
      howToStep('Instant Pot: Pressure cook for 12 minutes.'),
      howToStep('Stovetop: Simmer for 40 minutes.'),
    ]
    const SECTIONED = [
      { text: 'Rinse the lentils.', section: undefined },
      { text: 'Pressure cook for 12 minutes.', section: 'Instant Pot' },
      { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
    ]

    it('puts steps labelled with each way in its section', async () => {
      const result = await importFrom(LENTIL_URL, {
        [LENTIL_URL]: lentilPage(LABELLED),
      })

      expect(result.ok && result.recipe.steps).toEqual(SECTIONED)
      expect(result.ok && result.warnings).toEqual([])
    })

    it('splits a way that came as one paragraph, and says to check it', async () => {
      const result = await importFrom(LENTIL_URL, {
        [LENTIL_URL]: lentilPage([
          {
            '@type': 'HowToSection',
            name: 'Instant Pot Instructions:',
            itemListElement: [howToStep(PRESSURE_COOKED)],
          },
          {
            '@type': 'HowToSection',
            name: 'Stove Top Instructions:',
            itemListElement: [howToStep('Simmer for 40 minutes.')],
          },
        ]),
      })

      const steps = result.ok ? result.recipe.steps : []
      expect(steps.length).toBeGreaterThan(2)
      expect(
        steps
          .slice(0, -1)
          .map(({ text }) => text)
          .join(' '),
      ).toBe(PRESSURE_COOKED)
      expect(steps.map(({ section }) => section)).toEqual([
        ...steps.slice(0, -1).map(() => 'Instant Pot Instructions'),
        'Stove Top Instructions',
      ])
      expect(result.ok && result.warnings).toEqual([SPLIT_WARNING])
    })

    it('does the same in an import kept before', async () => {
      const kept: CachedImport = {
        id: 6,
        urls: [LENTIL_URL],
        recipe: {
          ...SOUP_DRAFT,
          steps: [
            { text: 'Instant Pot: Pressure cook for 12 minutes.' },
            { text: `Stovetop: ${PRESSURE_COOKED}` },
          ],
        },
        method: 'markup',
        trusted: true,
      }

      const result = await importRecipe(LENTIL_URL, {
        fetchPage: fakeFetch({}),
        cache: fakeCache([kept]),
      })

      const steps = result.ok ? result.recipe.steps : []
      expect(steps[0]).toEqual({
        text: 'Pressure cook for 12 minutes.',
        section: 'Instant Pot',
      })
      expect(
        steps
          .slice(1)
          .map(({ text }) => text)
          .join(' '),
      ).toBe(PRESSURE_COOKED)
      expect(
        steps.slice(1).every(({ section }) => section === 'Stovetop'),
      ).toBe(true)
      expect(steps.length).toBeGreaterThan(2)
      expect(result.ok && result.warnings).toEqual([SPLIT_WARNING])
    })

    it('keeps the steps as the page had them for the next person', async () => {
      const cache = fakeCache()

      await importFrom(
        LENTIL_URL,
        { [LENTIL_URL]: lentilPage(LABELLED) },
        { cache },
      )

      expect(cache.save).toHaveBeenCalledWith(
        expect.objectContaining({
          recipe: expect.objectContaining({
            steps: LABELLED.map(({ text }) => ({ text, section: undefined })),
          }),
        }),
      )
    })

    it('does the same for one read from photos', () => {
      const result = photoImport({
        ...AI_CHILI,
        steps: LABELLED.map(({ text }) => ({ text })),
      })

      expect(result.ok && result.recipe.steps).toEqual(SECTIONED)
    })
  })

  describe('headings a recipe card shows between its steps', () => {
    it('puts the steps under the headings the page’s card shows', async () => {
      const result = await importFrom(CURRY_URL, {
        [CURRY_URL]: curryPage(CURRY_HEAD),
      })

      expect(result.ok && result.recipe.steps).toEqual(SECTIONED)
      expect(methodNames(result)).toEqual(['Stovetop', 'Instant Pot'])
      expect(result.ok && result.warnings).toEqual([])
    })

    it('does the same from the text a browser sends with the page’s markup', async () => {
      const result = await importRecipe(CURRY_URL, {
        fetchPage: async () => ({ html: CURRY_HEAD, url: new URL(CURRY_URL) }),
        readText: () => SHOWN_TEXT,
      })

      expect(result.ok && result.recipe.steps).toEqual(SECTIONED)
      expect(methodNames(result)).toEqual(['Stovetop', 'Instant Pot'])
    })

    it('keeps the steps in their sections for the next person', async () => {
      const cache = fakeCache()

      await importFrom(
        CURRY_URL,
        { [CURRY_URL]: curryPage(CURRY_HEAD) },
        { cache },
      )

      expect(cache.save).toHaveBeenCalledWith(
        expect.objectContaining({
          recipe: expect.objectContaining({ steps: SECTIONED }),
        }),
      )
    })

    it('leaves steps the markup puts in sections as they are, without reading the text', async () => {
      const readText = jest.fn(() => SHOWN_TEXT)
      const head = curryHead([
        {
          '@type': 'HowToSection',
          name: 'On the stove',
          itemListElement: STOVE_TOP.map(text => howToStep(text)),
        },
        {
          '@type': 'HowToSection',
          name: 'In the Instant Pot',
          itemListElement: INSTANT_POT.map(text => howToStep(text)),
        },
      ])

      const result = await importFrom(
        CURRY_URL,
        { [CURRY_URL]: curryPage(head) },
        { readText },
      )

      expect(result.ok && result.recipe.steps).toEqual([
        ...STOVE_TOP.map(text => ({ text, section: 'On the stove' })),
        ...INSTANT_POT.map(text => ({ text, section: 'In the Instant Pot' })),
      ])
      expect(readText).not.toHaveBeenCalled()
    })

    it('reads the page’s text once, for its headings and for AI', async () => {
      const readText = jest.fn(() => SHOWN_TEXT)
      const readWithAi = jest.fn().mockResolvedValue({})
      // Without ingredients, so AI is asked for them
      const head = CURRY_HEAD.replace(
        /"recipeIngredient":\[[^\]]*\]/,
        '"recipeIngredient":[]',
      )

      const result = await importRecipe(CURRY_URL, {
        fetchPage: async () => ({ html: head, url: new URL(CURRY_URL) }),
        readText,
        readWithAi,
      })

      expect(readText).toHaveBeenCalledTimes(1)
      expect(readWithAi).toHaveBeenCalledWith(SHOWN_TEXT, new URL(CURRY_URL))
      expect(result.ok && result.recipe.steps).toEqual(SECTIONED)
    })
  })
})

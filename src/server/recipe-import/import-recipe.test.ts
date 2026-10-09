/** @jest-environment node */
import { type FetchPage, PageFetchError } from './fetch-page'
import { importRecipe } from './import-recipe'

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
  return async url => {
    const html = pages[url]
    if (html === undefined) throw new PageFetchError('HTTP_ERROR', `No ${url}`)
    return { html, url: new URL(url) }
  }
}

describe('server/recipe-import/import-recipe', () => {
  it('turns a recipe page into an editable draft', async () => {
    const result = await importRecipe(
      'https://soup.example.com/tomato',
      fakeFetch({ 'https://soup.example.com/tomato': RECIPE_PAGE }),
    )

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
    const result = await importRecipe(
      'https://www.pinterest.com/pin/1/',
      fakeFetch({
        'https://www.pinterest.com/pin/1/': PIN_PAGE,
        'https://soup.example.com/tomato': RECIPE_PAGE,
      }),
    )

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
    const result = await importRecipe(
      'https://www.pinterest.com/pin/1/',
      fakeFetch({ 'https://www.pinterest.com/pin/1/': PIN_PAGE }),
    )

    expect(result).toMatchObject({
      ok: true,
      found: false,
      recipe: { title: 'Tomato Soup pin' },
    })
    expect(result.ok && result.warnings[0]).toMatch(
      /^This pin links to soup\.example\.com, but that page couldn't be read/,
    )
  })

  it('explains when a page has no recipe details', async () => {
    const result = await importRecipe(
      'https://blog.example.com/post',
      fakeFetch({
        'https://blog.example.com/post':
          '<title>Our trip</title><meta property="og:image" content="https://blog.example.com/a.jpg">',
      }),
    )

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
    const result = await importRecipe(
      'https://soup.example.com/tomato',
      fakeFetch({ 'https://soup.example.com/tomato': page }),
    )

    expect(result.ok && result.warnings).toEqual([
      "We couldn't find the steps on this page. Add them below.",
    ])
  })

  it('returns fetch errors as results', async () => {
    const result = await importRecipe(
      'https://down.example.com/',
      fakeFetch({}),
    )

    expect(result).toEqual({
      ok: false,
      error: 'HTTP_ERROR',
      message: 'No https://down.example.com/',
    })
  })
})

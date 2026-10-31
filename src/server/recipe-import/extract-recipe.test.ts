/** @jest-environment node */
import { extractRecipe } from './extract-recipe'

const PAGE = new URL(
  'https://www.example-recipes.com/lemon-pasta/?utm_source=x',
)

function page(head: string, body = '') {
  return `<!doctype html><html><head>${head}</head><body>${body}</body></html>`
}

function jsonLd(data: unknown) {
  return `<script type="application/ld+json">${JSON.stringify(data)}</script>`
}

const OPEN_GRAPH = `
  <title>Lemon Pasta | Example Recipes</title>
  <meta property="og:title" content="Lemon Pasta - Example Recipes">
  <meta property="og:description" content="Bright and quick.">
  <meta property="og:image" content="/images/og.jpg">
  <meta property="og:site_name" content="Example Recipes">
  <link rel="canonical" href="https://www.example-recipes.com/lemon-pasta/">
`

describe('server/recipe-import/extract-recipe', () => {
  it('reads a Recipe from a Yoast-style @graph and resolves @id references', () => {
    const html = page(
      OPEN_GRAPH +
        jsonLd({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'ImageObject',
              '@id': '#primaryimage',
              url: 'https://cdn.example.com/lemon.jpg',
            },
            {
              '@type': ['Recipe', 'NewsArticle'],
              name: 'Lemon Pasta &amp; Peas',
              description: '<p>A <b>weeknight</b> favorite.</p>',
              image: { '@id': '#primaryimage' },
              prepTime: 'PT10M',
              cookTime: 'PT15M',
              recipeYield: ['4', '4 servings'],
              recipeCategory: 'Dinner',
              recipeCuisine: ['Italian'],
              keywords: 'pasta, Quick, weeknight',
              recipeIngredient: [
                '8 oz spaghetti',
                'For the sauce:',
                '1 lemon, zested',
                '2 tbsp butter',
              ],
              recipeInstructions: [
                {
                  '@type': 'HowToSection',
                  name: 'Cook the pasta',
                  itemListElement: [
                    { '@type': 'HowToStep', text: 'Boil the spaghetti.' },
                  ],
                },
                {
                  '@type': 'HowToSection',
                  name: 'Make the sauce',
                  itemListElement: [
                    { '@type': 'HowToStep', text: 'Melt the butter.' },
                    { '@type': 'HowToTip', text: 'Use good butter.' },
                    {
                      '@type': 'HowToStep',
                      name: 'Toss',
                      text: 'Toss with lemon &amp; pasta.',
                    },
                  ],
                },
              ],
            },
          ],
        }),
    )

    const { recipe, source } = extractRecipe(html, PAGE)

    expect(source).toBe('json-ld')
    expect(recipe).toEqual({
      title: 'Lemon Pasta & Peas',
      description: 'A weeknight favorite.',
      imageUrl: 'https://cdn.example.com/lemon.jpg',
      sourceName: 'Example Recipes',
      canonicalUrl: 'https://www.example-recipes.com/lemon-pasta/',
      prepTime: 10,
      cookTime: 15,
      totalTime: 25,
      servings: 4,
      tags: ['dinner', 'italian', 'pasta', 'quick', 'weeknight'],
      ingredients: [
        { text: '8 oz spaghetti' },
        { text: '1 lemon, zested', section: 'For the sauce' },
        { text: '2 tbsp butter', section: 'For the sauce' },
      ],
      steps: [
        { text: 'Boil the spaghetti.', section: 'Cook the pasta' },
        { text: 'Melt the butter.', section: 'Make the sauce' },
        { text: 'Toss with lemon & pasta.', section: 'Make the sauce' },
      ],
    })
  })

  it('splits string instructions on line breaks and drops numbering', () => {
    const html = page(
      jsonLd({
        '@type': 'Recipe',
        name: 'Toast',
        recipeIngredient: ['1 slice bread'],
        recipeInstructions:
          '1. Toast the bread.<br>2. Butter it.\nStep 3: Eat.',
      }),
    )

    expect(extractRecipe(html, PAGE).recipe.steps).toEqual([
      { text: 'Toast the bread.' },
      { text: 'Butter it.' },
      { text: 'Eat.' },
    ])
  })

  it('splits a whole method crammed into one numbered step', () => {
    const method =
      '1. Preheat the oven and grease a large baking dish with plenty of butter.' +
      '2. Whisk the eggs with the milk and a good pinch of salt and pepper. ' +
      '3. Pour into the dish and bake until set, about fifteen to eighteen minutes. ' +
      '4. Let it cool a little, then cut into squares and serve warm with toast.'
    const html = page(
      jsonLd({
        '@type': 'Recipe',
        name: 'Egg Bake',
        recipeInstructions: [{ '@type': 'HowToStep', text: method }],
      }),
    )

    expect(
      extractRecipe(html, PAGE).recipe.steps.map(step => step.text),
    ).toEqual([
      'Preheat the oven and grease a large baking dish with plenty of butter.',
      'Whisk the eggs with the milk and a good pinch of salt and pepper.',
      'Pour into the dish and bake until set, about fifteen to eighteen minutes.',
      'Let it cool a little, then cut into squares and serve warm with toast.',
    ])
  })

  // Splitting it is a guess, which the import makes and says to check
  const ONE_PARAGRAPH =
    'Heat oil and 1 tablespoon butter in a skillet over medium-high heat. Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side. Remove chicken from pan, and set aside. Add remaining butter and onion, apple, garlic, thyme and bay leaves. Saute until apple begins to get color and onions soften, about 6 minutes.'

  it.each([
    [
      'JSON-LD',
      page(
        jsonLd({
          '@type': 'Recipe',
          name: 'Apple Cider Chicken',
          recipeInstructions: [{ '@type': 'HowToStep', text: ONE_PARAGRAPH }],
        }),
      ),
    ],
    [
      'microdata',
      page(
        '',
        `<div itemscope itemtype="https://schema.org/Recipe">
          <h1 itemprop="name">Apple Cider Chicken</h1>
          <div itemprop="recipeInstructions">${ONE_PARAGRAPH}</div>
        </div>`,
      ),
    ],
  ])(
    'leaves a long method in %s that isn’t numbered as one step',
    (_, html) => {
      expect(extractRecipe(html, PAGE).recipe.steps).toEqual([
        { text: ONE_PARAGRAPH },
      ])
    },
  )

  it('reads JSON-LD with raw line breaks inside strings', () => {
    const html = page(`<script type="application/ld+json">
      {"@type": "Recipe", "name": "Soup", "recipeIngredient": ["1 onion
      , diced"]}
    </script>`)

    expect(extractRecipe(html, PAGE).recipe.ingredients).toEqual([
      { text: '1 onion , diced' },
    ])
  })

  it.each([
    ['in a nutrition object', { calories: '320 kcal' }, 320],
    ['in kilojoules', { calories: '1465 kJ' }, 350],
    ['with thousands', { calories: '1,200 calories' }, 1200],
    ['as a number', { calories: 280 }, 280],
    ['when it isn’t a number', { calories: 'n/a' }, undefined],
  ])('reads calories per serving %s', (_, nutrition, calories) => {
    const html = page(
      jsonLd({
        '@type': 'Recipe',
        name: 'Lemon Pasta',
        nutrition: { '@type': 'NutritionInformation', ...nutrition },
      }),
    )

    expect(extractRecipe(html, PAGE).recipe.calories).toBe(calories)
  })

  it('reads calories from nutrition referenced by @id', () => {
    const html = page(
      jsonLd({
        '@graph': [
          { '@type': 'NutritionInformation', '@id': '#n', calories: '450' },
          { '@type': 'Recipe', name: 'Stew', nutrition: { '@id': '#n' } },
        ],
      }),
    )

    expect(extractRecipe(html, PAGE).recipe.calories).toBe(450)
  })

  it('reads calories from microdata nutrition', () => {
    const html = page(
      '',
      `<div itemscope itemtype="https://schema.org/Recipe">
        <h1 itemprop="name">Muffins</h1>
        <div itemprop="nutrition" itemscope itemtype="https://schema.org/NutritionInformation">
          <span itemprop="calories">240 calories</span>
        </div>
      </div>`,
    )

    expect(extractRecipe(html, PAGE).recipe.calories).toBe(240)
  })

  it('falls back to microdata, including the older property names', () => {
    const html = page(
      '',
      `<div itemscope itemtype="https://schema.org/Recipe">
        <h1 itemprop="name">Muffins</h1>
        <img itemprop="photo" src="/muffins.jpg">
        <span itemprop="summary">Fluffy.</span>
        <time itemprop="prepTime" datetime="PT10M">10 min</time>
        <meta itemprop="cookTime" content="PT20M">
        <span itemprop="yield">12 muffins</span>
        <div itemprop="author" itemscope itemtype="https://schema.org/Person">
          <span itemprop="name">Pat</span>
        </div>
        <ul>
          <li itemprop="ingredient">2 cups flour</li>
          <li itemprop="recipeIngredient">1 cup sugar</li>
        </ul>
        <ol itemprop="instructions"><li>Mix.</li><li>Bake.</li></ol>
      </div>`,
    )

    const { recipe, source } = extractRecipe(html, PAGE)

    expect(source).toBe('microdata')
    expect(recipe).toMatchObject({
      title: 'Muffins',
      description: 'Fluffy.',
      imageUrl: 'https://www.example-recipes.com/muffins.jpg',
      prepTime: 10,
      cookTime: 20,
      totalTime: 30,
      servings: 12,
      ingredients: [{ text: '2 cups flour' }, { text: '1 cup sugar' }],
      steps: [{ text: 'Mix.' }, { text: 'Bake.' }],
    })
  })

  it('uses page metadata when there is no recipe markup', () => {
    const { recipe, source } = extractRecipe(page(OPEN_GRAPH), PAGE)

    expect(source).toBe('none')
    expect(recipe).toMatchObject({
      title: 'Lemon Pasta - Example Recipes',
      description: 'Bright and quick.',
      imageUrl: 'https://www.example-recipes.com/images/og.jpg',
      sourceName: 'Example Recipes',
      canonicalUrl: 'https://www.example-recipes.com/lemon-pasta/',
      ingredients: [],
      steps: [],
    })
  })

  it('ignores a canonical link that points to another site', () => {
    const html = page('<link rel="canonical" href="https://elsewhere.com/">')

    expect(extractRecipe(html, PAGE).recipe.canonicalUrl).toBe(PAGE.href)
  })

  it('falls back to the hostname for the site name', () => {
    expect(extractRecipe(page(''), PAGE).recipe.sourceName).toBe(
      'example-recipes.com',
    )
  })

  it('skips JSON-LD blocks that are not valid JSON', () => {
    const html = page(
      '<script type="application/ld+json">{ not json </script>' +
        jsonLd({ '@type': 'Recipe', name: 'Tea' }),
    )

    expect(extractRecipe(html, PAGE).recipe.title).toBe('Tea')
  })
})

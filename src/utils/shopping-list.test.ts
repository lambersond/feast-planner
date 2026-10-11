import { formatNumber, shoppingItems } from './shopping-list'

// Each call is another meal planned with the recipe, numbered from 1
let meals = 0
const from = (recipe: string, ...lines: [string, string][]) => {
  const meal = ++meals
  return lines.map(([quantity, name]) => ({ quantity, name, recipe, meal }))
}

// What the list says for each thing to buy
const amounts = (...lines: Parameters<typeof shoppingItems>[0]) =>
  Object.fromEntries(shoppingItems(lines).map(item => [item.name, item.amount]))

beforeEach(() => {
  meals = 0
})

describe('utils/shopping-list', () => {
  it('adds up the same ingredient across recipes', () => {
    const items = shoppingItems([
      ...from('Pancakes', ['2 cups', 'flour'], ['2', 'eggs']),
      ...from('Bread', ['1 1/2 cups', 'all-purpose flour, sifted']),
      ...from('Cake', ['1 cup', 'Flour'], ['3', 'large eggs, beaten']),
    ])

    expect(items).toEqual([
      {
        key: 'all-purpose flour',
        name: 'All-purpose flour',
        amount: '1 1/2 cups',
        recipes: ['Bread'],
        meals: [2],
      },
      {
        key: 'egg',
        name: 'Eggs',
        amount: '5',
        recipes: ['Pancakes', 'Cake'],
        meals: [1, 3],
      },
      {
        key: 'flour',
        name: 'Flour',
        amount: '3 cups',
        recipes: ['Pancakes', 'Cake'],
        meals: [1, 3],
      },
    ])
  })

  it('counts a recipe once for each meal it’s planned for', () => {
    expect(
      shoppingItems([
        ...from('Chili', ['1 lb', 'ground beef']),
        ...from('Chili', ['1 lb', 'ground beef']),
      ]),
    ).toEqual([
      expect.objectContaining({
        name: 'Ground beef',
        amount: '2 lb',
        recipes: ['Chili'],
        meals: [1, 2],
      }),
    ])
  })

  it.each([
    ['fractions', ['1/2 cup', '1/4 cup'], '3/4 cup'],
    ['mixed numbers', ['1 1/2 cups', '1½ cups'], '3 cups'],
    ['fraction characters', ['½ cup', '⅓ cup'], '0.83 cup'],
    ['decimals', ['1.5 cups', '0,5 cup'], '2 cups'],
    ['ranges', ['2-3 cloves', '1 clove'], '3-4 cloves'],
    ['ranges in words', ['1 to 2 tablespoons', '1 tbsp'], '2-3 tbsp'],
    ['an amount written with a hyphen', ['1-1/2 cups'], '1 1/2 cups'],
    ['units written many ways', ['2 Tbsp', '1 T', '1 tablespoon'], '4 tbsp'],
    ['teaspoons apart from tablespoons', ['1 t', '1 T'], '1 tsp + 1 tbsp'],
    ['abbreviations with a period', ['8 oz.', '4 ounces'], '12 oz'],
    ['different units side by side', ['1 cup', '2 tbsp'], '1 cup + 2 tbsp'],
    ['measures added in the recipe', ['½ cup + 2 tbsp'], '1/2 cup + 2 tbsp'],
    ['measures run together', ['1lb 5oz'], '1 lb + 5 oz'],
    ['metric given after a slash', ['100g/3½oz', '50 grams'], '150 g'],
    ['a note on the measure', ['1 cup (240ml)'], '1 cup'],
    ['a or an', ['a pinch', 'a pinch'], '2 pinches'],
  ])('reads %s', (_, quantities, amount) => {
    expect(
      amounts(
        ...quantities.map(quantity => ({
          quantity,
          name: 'x',
          recipe: 'r',
          meal: 1,
        })),
      ),
    ).toEqual({ X: amount })
  })

  it('keeps package sizes apart', () => {
    expect(
      amounts(
        ...from('Chili', ['1 (15 ounce) can', 'black beans']),
        ...from('Tacos', ['2 (15 ounce) cans', 'black beans, rinsed']),
        ...from('Soup', ['1 (28 ounce) can', 'black beans']),
      ),
    ).toEqual({ 'Black beans': '3 cans (15 oz) + 1 can (28 oz)' })
  })

  it('writes package sizes the same way, so they add up', () => {
    expect(
      amounts(
        ...from('Chili', ['1 (15 ounce) can', 'black beans']),
        ...from('Tacos', ['1 (15-oz.) can', 'black beans']),
        ...from('Soup', ['2 15-ounce cans', 'black beans']),
      ),
    ).toEqual({ 'Black beans': '4 cans (15 oz)' })
  })

  it('leaves out how full to fill a measure', () => {
    expect(
      amounts(
        ...from('Cookies', ['1 heaping cup', 'firmly packed brown sugar']),
        ...from('Cake', ['1 scant cup', 'brown sugar']),
        ...from('Pie', ['1/2 cup packed', 'light brown sugar']),
      ),
    ).toEqual({ 'Brown sugar': '2 cups', 'Light brown sugar': '1/2 cup' })
  })

  it('reads a unit written after the name', () => {
    expect(
      amounts(
        ...from('Pasta', ['2', 'garlic cloves, minced']),
        ...from('Soup', ['3 cloves', 'garlic']),
      ),
    ).toEqual({ Garlic: '5 cloves' })
  })

  it('lists what isn’t measured, saying when some is needed besides', () => {
    expect(
      amounts(
        ...from('Soup', ['', 'Salt, to taste'], ['1 tsp', 'pepper']),
        ...from('Salad', ['', 'pepper']),
      ),
    ).toEqual({ Salt: '', Pepper: '1 tsp + more' })
  })

  it('keeps an amount it can’t add up as it’s written', () => {
    expect(
      amounts(
        ...from('Soup', ['a few', 'sprigs of thyme']),
        ...from('Stew', ['2 sprigs', 'sprigs of thyme']),
      ),
    ).toEqual({ 'Sprigs of thyme': '2 sprigs + a few' })
  })

  it('leaves out the cutting, keeping what to buy', () => {
    expect(
      amounts(
        ...from('Salsa', ['1', 'finely chopped onion']),
        ...from('Soup', ['2', 'onions (about 1 lb), diced']),
      ),
    ).toEqual({ Onion: '3' })
  })

  it('keeps things that only sound alike apart', () => {
    expect(
      Object.keys(
        amounts(
          ...from('Soup', ['1 can', 'crushed tomatoes'], ['2', 'tomatoes']),
          ...from('Tacos', ['1 lb', 'ground beef'], ['1 lb', 'beef']),
        ),
      ),
    ).toEqual(['Beef', 'Crushed tomatoes', 'Ground beef', 'Tomatoes'])
  })

  it('skips lines with nothing to buy', () => {
    expect(shoppingItems(from('Soup', ['1 cup', ' (optional) ']))).toEqual([])
  })

  it.each([
    [3, '3'],
    [0.5, '1/2'],
    [2.25, '2 1/4'],
    [1 / 3 + 1 / 3, '2/3'],
    [0.999, '1'],
    [2.6, '2.6'],
  ])('writes %p as %p', (value, text) => {
    expect(formatNumber(value)).toBe(text)
  })
})

import { formatIngredient, parseIngredient } from './parse-ingredient'
import { UNIT_WORDS } from '@/constants/units'

describe('utils/parse-ingredient', () => {
  it.each([
    [
      '1 1/2 cups all-purpose flour, sifted',
      '1 1/2 cups',
      'all-purpose flour, sifted',
    ],
    ['2 Tbsp olive oil', '2 Tbsp', 'olive oil'],
    ['½ tsp salt', '½ tsp', 'salt'],
    ['1½ cups milk', '1½ cups', 'milk'],
    ['2 ½ cups stock', '2 ½ cups', 'stock'],
    ['1.5 lbs chicken thighs', '1.5 lbs', 'chicken thighs'],
    ['8 oz. cream cheese, softened', '8 oz.', 'cream cheese, softened'],
    ['2-3 cloves garlic, minced', '2-3 cloves', 'garlic, minced'],
    ['1 to 2 tablespoons honey', '1 to 2 tablespoons', 'honey'],
    ['1 (15 ounce) can black beans', '1 (15 ounce) can', 'black beans'],
    ['2 15-ounce cans chickpeas', '2 15-ounce cans', 'chickpeas'],
    ['1 cup (240ml) whole milk', '1 cup (240ml)', 'whole milk'],
    ['100g/3½oz butter', '100g/3½oz', 'butter'],
    ['1 1/2 cups/190 grams flour', '1 1/2 cups/190 grams', 'flour'],
    ['½ cup + 2 tbsp sugar', '½ cup + 2 tbsp', 'sugar'],
    ['1 cup of milk', '1 cup', 'milk'],
    ['a pinch of salt', 'a pinch', 'salt'],
    ['3 large eggs', '3', 'large eggs'],
    ['1 lemon, juiced', '1', 'lemon, juiced'],
    ['4 tortillas', '4', 'tortillas'],
    ['2 garlic cloves', '2', 'garlic cloves'],
    ['1 in. piece ginger', '1 in.', 'piece ginger'],
    ['2# ground beef', '2#', 'ground beef'],
  ])('splits %p', (line, quantity, name) => {
    expect(parseIngredient(line)).toEqual({ quantity, name })
  })

  it.each([
    'Salt and pepper, to taste',
    'Juice of 1 lemon',
    'Fresh basil, for serving',
  ])('keeps %p whole when it has no leading amount', line => {
    expect(parseIngredient(line)).toEqual({ quantity: '', name: line })
  })

  // The units the recipe prompt asks for are the ones amounts are read with
  it.each(Object.keys(UNIT_WORDS))('reads every unit, as %p', unit => {
    expect(parseIngredient(`2 ${unit} rice`)).toEqual({
      quantity: `2 ${unit}`,
      name: 'rice',
    })
  })

  it('strips bullets and extra whitespace', () => {
    expect(parseIngredient('▢  2   cups   rice ')).toEqual({
      quantity: '2 cups',
      name: 'rice',
    })
  })

  it('formats a parsed ingredient back into a line', () => {
    expect(formatIngredient({ quantity: '2 cups', name: 'rice' })).toBe(
      '2 cups rice',
    )
    expect(formatIngredient({ quantity: '', name: 'Salt' })).toBe('Salt')
  })
})

import { formatAmount } from './format-amount'

describe('utils/format-amount', () => {
  it.each([
    // Decimals near a fraction a cook measures
    ['0.5', '½'],
    ['1.25', '1¼'],
    ['0.333', '⅓'],
    ['0.67', '⅔'],
    ['2.125', '2⅛'],
    ['0.375', '⅜'],
    ['0.63', '⅝'],
    ['0.75', '¾'],
    ['0.875', '⅞'],
    // Sixths only to two places
    ['0.17', '⅙'],
    ['1.83', '1⅚'],
    ['0.15', '0.15'],
    // Whole numbers
    ['2.0', '2'],
    ['3', '3'],
    // Other decimals stay decimals, never rounded to nothing
    ['1.6', '1.6'],
    ['0.1', '0.1'],
    ['0.01', '0.01'],
    ['1.99', '1.99'],
    // A decimal comma, but not thousands
    ['0,5', '½'],
    ['1,6', '1.6'],
    ['1,000', '1,000'],
    // A decimal point between thousands, where a comma is the decimal one
    ['1.000', '1.000'],
    ['1.500', '1.500'],
    // Fractions typed, exactly
    ['1 1/2', '1½'],
    ['3/4', '¾'],
    ['1/3', '⅓'],
    ['2/6', '⅓'],
    ['3/2', '1½'],
    ['1/5', '1/5'],
    ['1 1/5', '1 1/5'],
    ['1/7', '1/7'],
    // Fraction characters, joined to the whole
    ['1 ½', '1½'],
    ['1½', '1½'],
    ['⅕', '⅕'],
  ])('writes the number %p as %p', (quantity, shown) => {
    expect(formatAmount(quantity)).toBe(shown)
  })

  it.each([
    ['1-1.5 cups', '1–1½ cups'],
    ['1 - 2', '1–2'],
    ['2—3 cloves', '2–3 cloves'],
    ['1/2-3/4 cup', '½–¾ cup'],
    ['1 1/2-2 cups', '1½–2 cups'],
    ['1 to 2 tablespoons', '1 to 2 tbsp'],
    ['2 or 3', '2 or 3'],
    // A mixed number with a hyphen, not a range
    ['1-1/2 cups', '1½ cups'],
    ['2-1/5 cups', '2 1/5 cups'],
    // But from nothing, it's a range
    ['0-1/4 tsp', '0–¼ tsp'],
    // Plural by the most it is
    ['½-1 cup', '½–1 cup'],
  ])('keeps the range %p as %p', (quantity, shown) => {
    expect(formatAmount(quantity)).toBe(shown)
  })

  it.each([
    ['2 tablespoons', '2 tbsp'],
    ['1 Tablespoon', '1 tbsp'],
    ['2 Tbsp', '2 tbsp'],
    ['2 tbs', '2 tbsp'],
    ['1 tbl', '1 tbsp'],
    ['1 T', '1 tbsp'],
    ['1 T.', '1 tbsp'],
    ['1 t', '1 tsp'],
    ['1 teaspoon', '1 tsp'],
    ['3/4 teaspoon', '¾ tsp'],
    ['2 tsp.', '2 tsp'],
    ['1 c', '1 cup'],
    ['2 c.', '2 cups'],
    ['8 ounces', '8 oz'],
    ['8 oz.', '8 oz'],
    ['1 fl. oz.', '1 fl oz'],
    ['2 fluid ounces', '2 fl oz'],
    ['1 pound', '1 lb'],
    ['1.25 lbs', '1¼ lb'],
    ['2#', '2 lb'],
    ['250 grams', '250 g'],
    ['250g', '250 g'],
    ['10 gr', '10 g'],
    ['1 kilogram', '1 kg'],
    ['500 mL', '500 ml'],
    ['500 millilitres', '500 ml'],
    ['1 L', '1 l'],
    ['2 liters', '2 l'],
    ['1 pint', '1 pt'],
    ['2 quarts', '2 qt'],
    ['1 gallon', '1 gal'],
    ['5 cm', '5 cm'],
    ['2 centimeters', '2 cm'],
    ['1 inch', '1 inch'],
    // It says how big a piece is, as in "2 inch piece", so it stays single
    ['2 in.', '2 inch'],
    ['2 inches', '2 inch'],
  ])('writes the unit of %p short, as %p', (quantity, shown) => {
    expect(formatAmount(quantity)).toBe(shown)
  })

  it.each([
    ['0.5 cup', '½ cup'],
    ['1 cups', '1 cup'],
    ['2 cup', '2 cups'],
    ['1 1/2 cup', '1½ cups'],
    ['1 clove', '1 clove'],
    ['2 clove', '2 cloves'],
    ['1 bunches', '1 bunch'],
    ['2 pinch', '2 pinches'],
    ['3 cans', '3 cans'],
    ['2 tins', '2 cans'],
    ['1 packet', '1 package'],
  ])('says %p in the singular or plural, as %p', (quantity, shown) => {
    expect(formatAmount(quantity)).toBe(shown)
  })

  it.each([
    ['1 (15 ounce) can', '1 (15 oz) can'],
    ['2 (15 oz) can', '2 (15 oz) cans'],
    ['2 15-ounce cans', '2 15-oz cans'],
    ['1-inch', '1-inch'],
    ['2-inches', '2-inch'],
    ['1 cup (240ml)', '1 cup (240 ml)'],
    ['(400 g)', '(400 g)'],
    ['1 can (14.5 ounces)', '1 can (14½ oz)'],
    ['100g/3½oz', '100 g/3½ oz'],
    ['½ cup + 2 tbsp', '½ cup + 2 tbsp'],
    ['1lb 5oz', '1 lb 5 oz'],
    ['1 1/2 cups/190 grams', '1½ cups/190 g'],
    // As the shopping list adds them up
    ['1 1/2 cups + 2 tbsp', '1½ cups + 2 tbsp'],
    ['2 cans (15-15.5 oz)', '2 cans (15–15½ oz)'],
    ['3 + more', '3 + more'],
  ])('formats each measure in %p, as %p', (quantity, shown) => {
    expect(formatAmount(quantity)).toBe(shown)
  })

  it.each([
    [''],
    ['to taste'],
    ['a handful'],
    ['a pinch'],
    ['2 large'],
    ['3 sm'],
    ['2x'],
    ['1.5x'],
    ['1/0 cup'],
    ['1,000 pieces'],
    ['(.5 cup)'],
    ['1 stick (.5 cup)'],
  ])('leaves %p as it is written', quantity => {
    expect(formatAmount(quantity)).toBe(quantity)
  })

  it('tidies the spaces it is written with', () => {
    expect(formatAmount('  1   1/2  cups ')).toBe('1½ cups')
  })
})

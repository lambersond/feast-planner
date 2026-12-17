import { hasAmount } from './ingredient-amount'

describe('utils/ingredient-amount', () => {
  it('counts any amount of its own', () => {
    expect(hasAmount({ quantity: '2 cups', name: 'flour' })).toBe(true)
  })

  it.each([
    'An egg',
    'A couple of eggs',
    'Half a lemon',
    'Several sprigs of thyme',
    'Two eggs',
    'Zest of one lemon',
    'A dozen clams',
    'salt, to taste',
    'Salt, as per taste',
    'Pepper to your taste',
    'Oil, as needed',
    'Water to cover',
    'a few basil leaves',
    'Oil for deep frying',
    'Oil for the pan',
    'Flour, for rolling',
    'Tortilla chips, for serving',
    'Parsley (garnish)',
    'splash of milk',
    'a pinch of nutmeg',
    'Juice of 1 lime',
    'Tomatoes (1 can)',
    'Chicken, 2 lbs',
    'Butter ½ stick',
  ])('reads %p as having an amount', name => {
    expect(hasAmount({ quantity: '', name })).toBe(true)
  })

  it.each([
    'salt',
    'parsley',
    'optional',
    'Walnuts, if desired',
    'Fresh cilantro',
    '2% milk',
    'Tipo 00 flour',
    'Chinese 5-spice powder',
    'Mrs. Dash seasoning',
    'Caramel drizzle',
    'Avocado',
    '',
  ])('reads %p as having no amount', name => {
    expect(hasAmount({ quantity: ' ', name })).toBe(false)
  })
})

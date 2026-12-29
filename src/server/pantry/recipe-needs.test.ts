import { recipeNeeds } from './recipe-needs'
import type { RecipeLine } from './types'

const line = (
  quantity: string,
  name: string,
  section?: string,
): RecipeLine => ({ quantity, name, section })

// What a recipe of these lines needs, by name
const namesOf = (lines: RecipeLine[]) =>
  recipeNeeds(lines).map(need => need.name)

describe('server/pantry/recipe-needs', () => {
  it.each([
    ['its name', line('1 cup', 'chopped fresh parsley, for serving')],
    ['its name', line('', 'Lime wedges, to serve')],
    ['its name', line('1 cup', 'walnuts (optional)')],
    ['its name', line('', 'Sesame seeds, for garnish')],
    ['its name', line('', 'Chives, to garnish')],
    ['its name', line('', 'Mint, for garnishing')],
    ['its name', line('', 'Hot sauce, if desired')],
    ['its name', line('', 'Chili flakes, as desired')],
    ['its name', line('1/2 cup', 'Granola, for topping')],
    ['its amount', line('1 cup, optional', 'walnuts')],
    ['its section’s words', line('1/2 cup', 'sour cream', 'For serving:')],
    ['its section’s words', line('1 tbsp', 'cilantro', 'To garnish')],
    ['its section, just “Garnish”', line('1 tbsp', 'cilantro', 'Garnish')],
    ['its section, just “Garnishes”', line('1 tbsp', 'chives', 'Garnishes')],
    ['its section’s words', line('1/2 cup', 'sour cream', 'For the garnish:')],
    ['its section, just “Toppings”', line('1/2 cup', 'salsa', 'Toppings:')],
  ])('leaves out a line that %s says is optional', (_case, optional) => {
    expect(namesOf([line('1 cup', 'rice'), optional])).toEqual(['Rice'])
  })

  it.each([
    line('', 'salt, to taste'),
    line('', 'olive oil, as needed'),
    // A section of toppings among others isn't optional on its own
    line('1 cup', 'mozzarella', 'For the topping'),
    // Words that only look like one, as "serving" alone
    line('4 servings', 'rice'),
    // Only the more is optional: the recipe still needs some
    line('1/2 cup', 'grated Parmesan cheese, plus more for serving'),
    line('2 tbsp', 'chopped parsley, plus extra for garnish'),
    line('1/4 cup, plus more for serving', 'olive oil'),
  ])('counts the line %j', counted => {
    expect(recipeNeeds([counted])).toHaveLength(1)
  })

  it.each([
    'water',
    'warm water',
    'lukewarm water',
    'hot water',
    'cold water',
    'cool water',
    'ice-cold water',
    'room-temperature water',
    'boiling water',
    'tap water',
    'filtered water',
    'ice water',
    'ice',
    'ice cubes',
  ])('leaves out %s, which is never bought', name => {
    expect(namesOf([line('1 cup', 'rice'), line('1 cup', name)])).toEqual([
      'Rice',
    ])
  })

  it('counts what the shopping list would buy, once for each match, the first', () => {
    expect(
      recipeNeeds([
        line('', 'Salt and pepper to taste'),
        line('1 tsp', 'kosher salt'),
        line('2 cups', 'baby spinach'),
        line('1 cup', 'spinach'),
        line('2', 'large eggs'),
        // Nothing the list would buy
        line('', 'Fresh'),
      ]),
    ).toEqual([
      { match: 'spinach', name: 'Baby spinach', canAdd: true },
      { match: 'black pepper', name: 'Black pepper', canAdd: true },
      { match: 'salt', name: 'Kosher salt', canAdd: true },
      { match: 'egg', name: 'Large eggs', canAdd: true },
    ])
  })

  it('counts nothing when every line is optional or water', () => {
    expect(
      recipeNeeds([
        line('1 cup', 'water'),
        line('', 'parsley', 'Garnish'),
        line('', 'Fresh'),
      ]),
    ).toEqual([])
  })

  it.each([
    // Named "Pepper", which the pantry keeps as black pepper
    ['a recipe’s “1 pepper”', line('1', 'pepper')],
    [
      'a name longer than the pantry keeps',
      line('1 cup', `${'extra '.repeat(14)}hot sauce`),
    ],
  ])('says Have it can’t add %s', (_case, written) => {
    expect(recipeNeeds([written])).toEqual([
      expect.objectContaining({ canAdd: false }),
    ])
  })
})

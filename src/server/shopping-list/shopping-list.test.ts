import {
  formatNumber,
  listKey,
  matchKey,
  SAME_AS,
  shoppingItems,
} from './shopping-list'

// Each call is another meal planned with the recipe, numbered from 1
let meals = 0
const from = (recipe: string, ...lines: [string, string][]) => {
  const meal = ++meals
  return lines.map(([quantity, name]) => ({ quantity, name, recipe, meal }))
}

// What the list says for each thing to buy
const amounts = (...lines: Parameters<typeof shoppingItems>[0]) =>
  Object.fromEntries(shoppingItems(lines).map(item => [item.name, item.amount]))

// Lines of recipes, each planned for one meal, numbered in the order they come
const planned = (lines: string[][]) => {
  const recipes = [...new Set(lines.map(line => line[2]))]
  return lines.map(([quantity, name, recipe]) => ({
    quantity,
    name,
    recipe,
    meal: recipes.indexOf(recipe) + 1,
  }))
}

// What the list says for each thing to buy, in the order it lists them
const listed = (lines: string[][]) =>
  shoppingItems(planned(lines)).map(({ name, amount }) => [name, amount])

// Expects a line of one recipe and a line of another to be one thing to buy
const addsUp = (
  quantityA: string,
  nameA: string,
  quantityB: string,
  nameB: string,
) => {
  expect(
    shoppingItems([
      ...from('Soup', [quantityA, nameA]),
      ...from('Stew', [quantityB, nameB]),
    ]),
  ).toEqual([expect.objectContaining({ recipes: ['Soup', 'Stew'] })])
}

// A week of seven dinners, written the way the big US recipe sites write them
const WEEK: Record<string, string[][]> = {
  'Weeknight Bolognese': [
    ['2 tablespoons', 'extra-virgin olive oil'],
    ['1 medium', 'yellow onion, finely chopped'],
    ['2', 'carrots, peeled and finely chopped'],
    ['2', 'celery ribs, finely chopped'],
    ['4', 'garlic cloves, minced'],
    ['1 pound', 'ground beef'],
    ['1/2 pound', 'ground pork'],
    ['2 tablespoons', 'tomato paste'],
    ['1/2 cup', 'dry red wine'],
    ['1 (28-ounce) can', 'crushed tomatoes'],
    ['1/2 cup', 'whole milk'],
    ['1 teaspoon', 'kosher salt'],
    ['1/2 teaspoon', 'freshly ground black pepper'],
    ['1 pound', 'spaghetti'],
    ['1/2 cup', 'grated Parmesan cheese, plus more for serving'],
    ['1/4 cup', 'chopped fresh basil'],
  ],
  'Sheet Pan Chicken Fajitas': [
    ['1 1/2 lbs', 'boneless skinless chicken breasts, sliced'],
    ['3', 'bell peppers, sliced'],
    ['1', 'large onion, sliced'],
    ['3 Tbsp', 'olive oil'],
    ['1 Tbsp', 'chili powder'],
    ['1 tsp', 'ground cumin'],
    ['1 tsp', 'garlic powder'],
    ['1/2 tsp', 'smoked paprika'],
    ['1 tsp', 'salt'],
    ['1', 'lime, juiced'],
    ['8', 'small flour tortillas'],
    ['1/4 cup', 'fresh cilantro, chopped'],
    ['', 'sour cream, for serving'],
  ],
  'Lemon Garlic Butter Salmon': [
    ['4 (6-ounce)', 'salmon fillets'],
    ['2 tablespoons', 'unsalted butter, melted'],
    ['3 cloves', 'garlic, minced'],
    ['2 tablespoons', 'freshly squeezed lemon juice'],
    ['1 teaspoon', 'lemon zest'],
    ['', 'Kosher salt and freshly ground black pepper, to taste'],
    ['2 tablespoons', 'chopped fresh parsley leaves'],
    ['1 1/2 pounds', 'baby potatoes, halved'],
    ['12 ounces', 'green beans, trimmed'],
    ['1/4 cup', 'extra virgin olive oil'],
  ],
  'Chicken and Broccoli Stir Fry': [
    ['1 pound', 'boneless skinless chicken thighs, cut into 1-inch pieces'],
    ['1/4 cup', 'low-sodium soy sauce'],
    ['2 tablespoons', 'honey'],
    ['1 tablespoon', 'rice vinegar'],
    ['1 tablespoon', 'cornstarch'],
    ['1 tablespoon', 'toasted sesame oil'],
    ['2 tablespoons', 'vegetable oil'],
    ['4 cups', 'broccoli florets'],
    ['3', 'garlic cloves, minced'],
    ['1 tablespoon', 'grated fresh ginger'],
    ['3', 'scallions, thinly sliced'],
    ['1 1/2 cups', 'jasmine rice'],
  ],
  'Black Bean Sweet Potato Chili': [
    ['2 tablespoons', 'olive oil'],
    ['1 large', 'onion, diced'],
    ['1', 'red bell pepper, chopped'],
    ['4 cloves', 'garlic, pressed or minced'],
    ['2 tablespoons', 'chili powder'],
    ['2 teaspoons', 'ground cumin'],
    ['1 teaspoon', 'smoked paprika'],
    ['1/2 teaspoon', 'dried oregano'],
    ['1 (28 ounce) can', 'diced tomatoes'],
    ['2 (15 ounce) cans', 'black beans, rinsed and drained'],
    ['1 (15 oz.) can', 'kidney beans, drained'],
    ['2 cups', 'low-sodium vegetable broth'],
    ['1 medium', 'sweet potato, peeled and diced'],
    ['1 teaspoon', 'salt'],
    ['1', 'avocado, diced, for serving'],
    ['1/2 cup', 'shredded cheddar cheese'],
    ['2 tablespoons', 'fresh lime juice'],
  ],
  'Baked Ziti': [
    ['1 pound', 'dry ziti pasta'],
    ['1', 'onion, chopped'],
    ['1 pound', 'lean ground beef'],
    ['2 (26 ounce) jars', 'spaghetti sauce'],
    ['6 ounces', 'provolone cheese, sliced'],
    ['1 1/2 cups', 'sour cream'],
    ['6 ounces', 'mozzarella cheese, shredded'],
    ['2 tablespoons', 'grated Parmesan cheese'],
  ],
  'Sunday Roast Chicken': [
    ['1 (4 to 5 pound)', 'whole chicken'],
    ['4 tablespoons', 'butter, softened'],
    ['1', 'lemon, halved'],
    ['1 head', 'garlic, halved crosswise'],
    ['4 sprigs', 'fresh thyme'],
    ['2 teaspoons', 'kosher salt'],
    ['1 teaspoon', 'black pepper'],
    ['1 lb', 'carrots, cut into chunks'],
    ['2 medium', 'yellow onions, quartered'],
    ['1 cup', 'low-sodium chicken broth'],
    ['2 Tbsp', 'all-purpose flour'],
  ],
}

const WEEK_LINES = Object.entries(WEEK).flatMap(([recipe, lines]) =>
  lines.map(([quantity, name]) => [quantity, name, recipe]),
)
const week = planned(WEEK_LINES)

beforeEach(() => {
  meals = 0
})

describe('server/shopping-list/shopping-list', () => {
  it('adds up the same ingredient across recipes', () => {
    const items = shoppingItems([
      ...from('Pancakes', ['2 cups', 'flour'], ['2', 'eggs']),
      ...from('Bread', ['1 1/2 cups', 'all-purpose flour, sifted']),
      ...from('Cake', ['1 cup', 'Flour'], ['3', 'large eggs, beaten']),
    ])

    // All-purpose flour does for every recipe, so it's what to buy
    expect(items).toEqual([
      {
        key: 'flour',
        name: 'All-purpose flour',
        amount: '4 1/2 cups',
        recipes: ['Pancakes', 'Bread', 'Cake'],
        meals: [1, 2, 3],
      },
      {
        key: 'egg',
        name: 'Eggs',
        amount: '5',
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
    [
      'fraction characters, rounding up an amount no measure writes',
      ['½ cup', '⅓ cup'],
      '7/8 cup',
    ],
    ['decimals', ['1.5 cups', '0,5 cup'], '2 cups'],
    ['ranges', ['2-3 cloves', '1 clove'], '3-4 cloves'],
    ['ranges in words', ['1 to 2 tablespoons', '1 tbsp'], '2-3 tbsp'],
    ['an amount written with a hyphen', ['1-1/2 cups'], '1 1/2 cups'],
    ['units written many ways', ['2 Tbsp', '1 T', '1 tablespoon'], '4 tbsp'],
    ['teaspoons with tablespoons', ['1 t', '1 T'], '1 tbsp + 1 tsp'],
    ['abbreviations with a period', ['8 oz.', '4 ounces'], '12 oz'],
    ['different units side by side', ['1 cup', '2 tbsp'], '1 cup + 2 tbsp'],
    ['measures added in the recipe', ['½ cup + 2 tbsp'], '1/2 cup + 2 tbsp'],
    ['measures run together', ['1lb 5oz'], '1 lb + 5 oz'],
    ['metric given after a slash', ['100g/3½oz', '50 grams'], '150 g'],
    ['a note on the measure', ['1 cup (240ml)'], '1 cup'],
    ['a or an', ['a pinch', 'a pinch'], '2 pinches'],
    ['fluid ounces with periods', ['8 fl. oz.', '1 cup'], '2 cups'],
    [
      'package sizes in fluid ounces with periods',
      ['1 (13.5 fl. oz.) can', '1 (13.5 oz) can'],
      '2 cans (13.5 oz)',
    ],
    ['a whole end of a range', ['1/2 tbsp', '1/2-1 tsp'], '2-2 1/2 tsp'],
    [
      'a whole cup at the end of a range',
      ['3/4 cup', '1/4-1/3 cup'],
      '1-1 1/8 cups',
    ],
    [
      'a range that writes as one amount',
      ['1/2 cup', '1/4-1/2 tsp'],
      '1/2 cup',
    ],
    ['a cup and a little more as a cup', ['1 cup', '1/2 tsp'], '1 cup'],
    [
      'a third of a cup written as a decimal, with a tablespoon',
      ['0.333 cup', '1 tablespoon'],
      '1/3 cup + 1 tbsp',
    ],
    [
      'a third of a cup written as a decimal, with a quarter cup',
      ['0.333 cup', '1/4 cup'],
      '5/8 cup',
    ],
    ['a few milligrams, rounding up rather than to 0', ['1/2 mg'], '0.01 g'],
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
    // Pepper measured in spoons, or not at all, is black pepper
    expect(
      amounts(
        ...from('Soup', ['', 'Salt, to taste'], ['1 tsp', 'pepper']),
        ...from('Salad', ['', 'pepper']),
      ),
    ).toEqual({ Salt: '', 'Black pepper': '1 tsp + more' })
  })

  it('keeps an amount it can’t add up as it’s written', () => {
    expect(
      amounts(
        ...from('Soup', ['a few', 'sprigs of thyme']),
        ...from('Stew', ['2 sprigs', 'sprigs of thyme']),
      ),
    ).toEqual({ Thyme: '2 sprigs + a few sprigs' })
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

  // Recipes' lines, and what the list says for each thing to buy, A to Z
  it.each([
    [
      'adds up one unit as the recipes write it',
      [
        ['2 Tbsp', 'olive oil', 'Tacos'],
        ['1 T', 'olive oil', 'Chili'],
        ['1 tablespoon', 'olive oil', 'Salmon'],
      ],
      { 'Olive oil': '4 tbsp' },
    ],
    [
      'adds teaspoons to a tablespoon',
      [
        ['1 t', 'ground cumin', 'Tacos'],
        ['1 T', 'ground cumin', 'Chili'],
      ],
      { 'Ground cumin': '1 tbsp + 1 tsp' },
    ],
    [
      'writes teaspoons that make a tablespoon as one',
      [
        ['1 1/2 tsp', 'ground cumin', 'Tacos'],
        ['1 1/2 teaspoons', 'cumin', 'Chili'],
      ],
      { 'Ground cumin': '1 tbsp' },
    ],
    [
      'keeps teaspoons that make no clean tablespoon in teaspoons',
      [
        ['2 tsp', 'smoked paprika', 'Tacos'],
        ['2 tsp', 'smoked paprika', 'Chili'],
      ],
      { 'Smoked paprika': '4 tsp' },
    ],
    [
      'writes tablespoons that make a cup as a cup',
      [
        ['8 tbsp', 'butter', 'Cookies'],
        ['8 tablespoons', 'butter', 'Rolls'],
      ],
      { Butter: '1 cup' },
    ],
    [
      'keeps tablespoons short of a cup in tablespoons',
      [
        ['6 tbsp', 'soy sauce', 'Stir fry'],
        ['6 tbsp', 'soy sauce', 'Noodles'],
      ],
      { 'Soy sauce': '12 tbsp' },
    ],
    [
      'adds tablespoons to a cup',
      [
        ['1 cup', 'whole milk', 'Pancakes'],
        ['2 tbsp', 'whole milk', 'Mash'],
      ],
      { 'Whole milk': '1 cup + 2 tbsp' },
    ],
    [
      'writes a half cup and tablespoons that make a clean cup amount in cups',
      [
        ['1/2 cup', 'sour cream', 'Tacos'],
        ['4 tbsp', 'sour cream', 'Dip'],
      ],
      { 'Sour cream': '3/4 cup' },
    ],
    [
      'writes a quarter cup and tablespoons that make no clean cup amount side by side',
      [
        ['1/4 cup', 'soy sauce', 'Stir fry'],
        ['3 tbsp', 'soy sauce', 'Noodles'],
      ],
      { 'Soy sauce': '1/4 cup + 3 tbsp' },
    ],
    [
      'rounds a half and a third of a cup up to an amount a measure writes',
      [
        ['½ cup', 'heavy cream', 'Pasta'],
        ['⅓ cup', 'heavy cream', 'Soup'],
      ],
      { 'Heavy cream': '7/8 cup' },
    ],
    [
      'rounds two thirds and a half of a cup up to an amount a measure writes',
      [
        ['2/3 cup', 'heavy cream', 'Pasta'],
        ['1/2 cup', 'heavy cream', 'Soup'],
      ],
      { 'Heavy cream': '1 1/4 cups' },
    ],
    [
      'adds a teaspoon to a cup',
      [
        ['1 cup', 'honey', 'Granola'],
        ['1 tsp', 'honey', 'Dressing'],
      ],
      { Honey: '1 cup + 1 tsp' },
    ],
    [
      'keeps measures a recipe adds up itself',
      [['½ cup + 2 tbsp', 'sugar', 'Cake']],
      { Sugar: '1/2 cup + 2 tbsp' },
    ],
    [
      'writes quarters of a cup before thirds',
      [
        ['3/4 cup', 'chicken broth', 'Risotto'],
        ['1/2 cup', 'chicken broth', 'Soup'],
        ['2 tbsp', 'chicken broth', 'Gravy'],
      ],
      { 'Chicken broth': '1 1/4 cups + 2 tbsp' },
    ],
    [
      'adds fluid ounces into cups',
      [
        ['8 fl oz', 'beef broth', 'Chili'],
        ['1 cup', 'beef broth', 'Stew'],
      ],
      { 'Beef broth': '2 cups' },
    ],
    [
      'keeps fluid ounces alone in fluid ounces',
      [
        ['12 fl oz', 'beer', 'Chili'],
        ['12 fl oz', 'beer', 'Brats'],
      ],
      { Beer: '24 fl oz' },
    ],
    [
      'adds quarts into cups',
      [
        ['1 quart', 'vegetable broth', 'Soup'],
        ['2 cups', 'vegetable broth', 'Rice'],
      ],
      { 'Vegetable broth': '6 cups' },
    ],
    [
      'adds ounces into pounds',
      [
        ['1 lb', 'ground beef', 'Chili'],
        ['8 oz', 'ground beef', 'Tacos'],
      ],
      { 'Ground beef': '1 1/2 lb' },
    ],
    [
      'keeps ounces alone in ounces',
      [
        ['12 oz', 'penne pasta', 'Tuscan pasta'],
        ['8 oz', 'penne pasta', 'Pasta salad'],
      ],
      { 'Penne pasta': '20 oz' },
    ],
    [
      'writes ounces beside pounds when they make no quarter pound',
      [
        ['1 lb', 'baby spinach', 'Salad'],
        ['5 oz', 'baby spinach', 'Pasta'],
      ],
      { 'Baby spinach': '1 lb + 5 oz' },
    ],
    [
      'writes a half pound and ounces under a pound in ounces',
      [
        ['1/2 lb', 'bacon', 'Carbonara'],
        ['2 oz', 'bacon', 'Salad'],
      ],
      { Bacon: '10 oz' },
    ],
    [
      'adds grams to kilograms',
      [
        ['500 g', 'potatoes', 'Roast'],
        ['1 kg', 'potatoes', 'Mash'],
      ],
      { Potatoes: '1.5 kg' },
    ],
    [
      'writes grams that reach a kilogram in kilograms',
      [
        ['600 g', 'chicken thighs', 'Traybake'],
        ['600g', 'chicken thighs', 'Curry'],
      ],
      { 'Chicken thighs': '1.2 kg' },
    ],
    [
      'adds millilitres, decilitres and litres',
      [
        ['200 ml', 'milk', 'Bechamel'],
        ['2 dl', 'milk', 'Pancakes'],
        ['1 l', 'milk', 'Rice pudding'],
      ],
      { Milk: '1.4 l' },
    ],
    [
      'writes metric amounts in decimals',
      [['1 1/2 kg', 'beef chuck', 'Stew']],
      { 'Beef chuck': '1.5 kg' },
    ],
    [
      'keeps metric and US measures side by side',
      [
        ['1 lb', 'green beans', 'Salmon'],
        ['200g', 'green beans', 'Salad'],
        ['2 tbsp', 'olive oil', 'Salmon'],
        ['100ml', 'olive oil', 'Focaccia'],
      ],
      { 'Green beans': '1 lb + 200 g', 'Olive oil': '2 tbsp + 100 ml' },
    ],
    [
      'keeps volume and weight side by side',
      [
        ['8 oz', 'shredded mozzarella', 'Ziti'],
        ['1 cup', 'shredded mozzarella cheese', 'Pizza'],
        ['1 cup', 'flour', 'Pancakes'],
        ['120 g', 'flour', 'Scones'],
      ],
      { Flour: '1 cup + 120 g', Mozzarella: '8 oz + 1 cup' },
    ],
    [
      'adds up ranges',
      [
        ['2-3 cloves', 'garlic', 'Soup'],
        ['1 clove', 'garlic', 'Dressing'],
        ['1 to 2 tablespoons', 'honey', 'Dressing'],
        ['1 tbsp', 'honey', 'Tea'],
      ],
      { Garlic: '3-4 cloves', Honey: '2-3 tbsp' },
    ],
    [
      'adds up ranges across units',
      [
        ['2-3 tbsp', 'lime juice', 'Tacos'],
        ['1/4 cup', 'fresh lime juice', 'Salsa'],
        ['1-1 1/2 lb', 'shrimp', 'Scampi'],
        ['8 oz', 'shrimp', 'Tacos'],
      ],
      { 'Lime juice': '6-7 tbsp', Shrimp: '1 1/2-2 lb' },
    ],
    [
      'counts package sizes within a tenth of each other as one size',
      [
        ['1 (15 ounce) can', 'black beans', 'Chili'],
        ['1 (15.5 oz) can', 'black beans, rinsed and drained', 'Tacos'],
        ['1 (28 ounce) can', 'black beans', 'Soup'],
      ],
      { 'Black beans': '2 cans (15-15.5 oz) + 1 can (28 oz)' },
    ],
    [
      'counts package sizes in fluid ounces as ounces',
      [
        ['1 13oz. can', 'coconut milk ($1.99)', 'Curry'],
        ['1 (13.5 fl oz) can', 'coconut milk', 'Soup'],
      ],
      { 'Coconut milk': '2 cans (13-13.5 oz)' },
    ],
    [
      'keeps package sizes in other units, and cans of no size, apart',
      [
        ['1 (14 oz) can', 'chickpeas', 'Curry'],
        ['1 (400g) tin', 'chickpeas', 'Stew'],
        ['1 can', 'chickpeas', 'Salad'],
      ],
      { Chickpeas: '1 can (14 oz) + 1 can (400 g) + 1 can' },
    ],
    [
      'reads a size in brackets after a can as its size',
      [
        ['1 can (28 Ounce)', 'whole tomatoes', 'Sauce'],
        ['1 (28 oz) can', 'whole tomatoes', 'Soup'],
      ],
      { 'Whole tomatoes': '2 cans (28 oz)' },
    ],
    [
      'lists words that count something once for each recipe',
      [
        ['1 (32 oz) carton', 'chicken broth', 'Soup'],
        ['1 (32 oz) carton', 'chicken broth', 'Risotto'],
        ['a few', 'sprigs of thyme', 'Soup'],
        ['a few', 'sprigs of thyme', 'Stew'],
      ],
      {
        'Chicken broth': '1 (32 oz) carton + 1 (32 oz) carton',
        Thyme: 'a few sprigs',
      },
    ],
    [
      'reads a size in brackets after a count as a note',
      [
        ['4 (6-ounce)', 'salmon fillets', 'Sheet pan'],
        ['2 (6 oz)', 'salmon fillets', 'Bowls'],
      ],
      { 'Salmon fillets': '6' },
    ],
    [
      'keeps a can of diced tomatoes apart from tomatoes',
      [
        ['1 (14.5 oz) can', 'diced tomatoes, undrained', 'Chili'],
        ['1 can', 'diced tomatoes', 'Soup'],
        ['2', 'Roma tomatoes, diced', 'Salsa'],
        ['1 cup', 'diced tomatoes', 'Tacos'],
        ['1 (28 ounce) can', 'crushed tomatoes', 'Chili'],
      ],
      {
        'Crushed tomatoes': '1 can (28 oz)',
        'Diced tomatoes': '1 can (14.5 oz) + 1 can',
        'Roma tomatoes': '2',
        Tomatoes: '1 cup',
      },
    ],
    [
      'counts eggs of any size together',
      [
        ['2', 'eggs', 'Pancakes'],
        ['1', 'egg', 'Meatballs'],
        ['3', 'large eggs, beaten', 'Quiche'],
      ],
      { Eggs: '6' },
    ],
    [
      'names a size only when every line agrees on it',
      [
        ['1', 'large egg', 'Chili'],
        ['1', 'Large Eggs, beaten', 'Soup'],
        ['1', 'large onion, diced', 'Chili'],
        ['2', 'small onions', 'Soup'],
        ['1', 'onion', 'Tacos'],
      ],
      { 'Large egg': '2', Onion: '4' },
    ],
    [
      'counts a size in the amount as one',
      [
        ['1 large', 'onion, diced', 'Chili'],
        ['1 large', 'onion', 'Soup'],
        ['2 medium', 'onions', 'Stew'],
      ],
      { Onion: '4' },
    ],
    [
      'keeps a count and a measure side by side',
      [
        ['1', 'yellow onion', 'Chili'],
        ['1 cup', 'diced onion', 'Soup'],
      ],
      { 'Yellow onion': '1 + 1 cup' },
    ],
    [
      'keeps cloves, a head and garlic powder apart',
      [
        ['3 cloves', 'garlic', 'Pasta'],
        ['2', 'garlic cloves, minced', 'Tacos'],
        ['1 head', 'garlic, halved crosswise', 'Roast chicken'],
        ['1 tsp', 'garlic powder', 'Rub'],
      ],
      { Garlic: '5 cloves + 1 head', 'Garlic powder': '1 tsp' },
    ],
    [
      'says when some is needed besides a measure',
      [
        ['', 'Salt, to taste', 'Soup'],
        ['', 'salt to taste', 'Tacos'],
        ['1 tsp', 'salt', 'Bread'],
      ],
      { Salt: '1 tsp + more' },
    ],
    [
      'reads words that only say some is needed as more',
      [
        ['to taste', 'black pepper', 'Soup'],
        ['1/2 tsp', 'black pepper', 'Salmon'],
        ['a few', 'sprigs of thyme', 'Soup'],
        ['2 sprigs', 'thyme', 'Stew'],
      ],
      { 'Black pepper': '1/2 tsp + more', Thyme: '2 sprigs + a few sprigs' },
    ],
    [
      'keeps a pinch and a stick as they are',
      [
        ['1/8 tsp', 'cayenne pepper', 'Chili'],
        ['a pinch', 'cayenne', 'Eggs'],
        ['1 stick', 'butter', 'Cookies'],
        ['4 tbsp', 'butter', 'Rolls'],
      ],
      { Butter: '1 stick + 4 tbsp', 'Cayenne pepper': '1/8 tsp + 1 pinch' },
    ],
    [
      'reads a unit written before the name',
      [
        ['', 'Pinch of salt', 'Eggs'],
        ['1 tsp', 'salt', 'Bread'],
        ['2', 'celery ribs, finely chopped', 'Soup'],
        ['3 stalks', 'celery', 'Stew'],
        ['', 'handful of fresh basil', 'Pasta'],
        ['1/4 cup', 'fresh basil leaves', 'Pizza'],
      ],
      {
        Basil: '1 handful + 1/4 cup',
        Celery: '5 stalks',
        Salt: '1 pinch + 1 tsp',
      },
    ],
    [
      'matches irregular plurals, and plurals in any word',
      [
        ['2', 'bay leaves', 'Soup'],
        ['1', 'bay leaf', 'Rice'],
        ['1 lb', 'Brussels sprouts, halved', 'Roast'],
        ['8 oz', 'brussel sprouts', 'Salad'],
      ],
      { 'Bay leaves': '3', 'Brussels sprouts': '1 1/2 lb' },
    ],
    [
      'reads whole cloves as the spice, not cloves of something',
      [
        ['6', 'whole cloves', 'Ham'],
        ['4', 'whole cloves', 'Mulled wine'],
        ['2', 'garlic cloves', 'Pasta'],
      ],
      { Garlic: '2 cloves', 'Whole cloves': '10' },
    ],
    [
      'lists a unit with only describing words before it, not leaving it out',
      [['4', 'large cloves', 'Roast']],
      { 'Large cloves': '4' },
    ],
    [
      'reads a bracket left open',
      [
        ['1 cup', 'chicken broth (low sodium', 'Soup'],
        ['1', '(15 oz can black beans, drained', 'Chili'],
        ['2', 'garlic cloves)', 'Pasta'],
      ],
      {
        '15 oz can black beans': '1',
        'Chicken broth': '1 cup',
        Garlic: '2 cloves',
      },
    ],
    [
      'keeps the "and" between two things',
      [
        ['1 tbsp', 'flaxseed and chopped walnuts', 'Granola'],
        ['1 cup', 'red and shredded green cabbage', 'Slaw'],
      ],
      { 'Flaxseed and walnuts': '1 tbsp', 'Red and green cabbage': '1 cup' },
    ],
    [
      'matches names with hyphens, apostrophes, accents or another spelling',
      [
        ['1 cup', "confectioners' sugar", 'Cake'],
        ['1/2 cup', "confectioner's sugar", 'Glaze'],
        ['2', 'jalapeños, seeded', 'Salsa'],
        ['1', 'jalapeno pepper', 'Chili'],
        ['1 cup', 'Greek yoghurt', 'Curry'],
        ['1/2 cup', 'greek yogurt', 'Dip'],
        ['1/2 cup', 'half-and-half', 'Soup'],
        ['1/4 cup', 'half & half', 'Coffee'],
      ],
      {
        "Confectioners' sugar": '1 1/2 cups',
        'Greek yoghurt': '1 1/2 cups',
        'Half-and-half': '3/4 cup',
        Jalapeños: '3',
      },
    ],
    [
      'leaves out how it was readied',
      [
        ['2 tbsp', 'freshly squeezed lemon juice', 'Salmon'],
        ['1/4 cup', 'lemon juice', 'Hummus'],
        ['1 lb', 'peeled and deveined shrimp', 'Scampi'],
        ['1 lb', 'shrimp', 'Tacos'],
        ['2', 'ripe bananas', 'Bread'],
        ['3', 'very ripe bananas, mashed', 'Muffins'],
        ['1 tsp', 'pure vanilla extract', 'Cake'],
        ['1 1/2 tsp', 'vanilla', 'Cookies'],
      ],
      {
        Bananas: '5',
        'Lemon juice': '1/4 cup + 2 tbsp',
        Shrimp: '2 lb',
        'Vanilla extract': '2 1/2 tsp',
      },
    ],
    [
      'leaves out notes at the end of a name',
      [
        ['2 tbsp', 'olive oil plus more for drizzling', 'Soup'],
        ['1 tbsp', 'curry powder*', 'Curry'],
        ['2 tsp', 'curry powder', 'Lentils'],
        ['', 'flaky sea salt for serving', 'Salad'],
      ],
      {
        'Curry powder': '1 tbsp + 2 tsp',
        'Flaky sea salt': '',
        'Olive oil': '2 tbsp',
      },
    ],
    [
      'leaves out notes in brackets, and brackets inside them',
      [
        ['1 cup', 'frozen peas and carrots (thawed (12 ounces))', 'Soup'],
        ['1 cup', 'frozen peas and carrots', 'Pie'],
      ],
      { 'Frozen peas and carrots': '2 cups' },
    ],
    [
      'reads past a comma after a describing word',
      [
        ['2', 'boneless, skinless chicken breasts', 'Fajitas'],
        ['1 lb', 'boneless skinless chicken breasts, cubed', 'Curry'],
        ['1', 'large, ripe avocado', 'Tacos'],
        ['1', 'avocado, diced', 'Salad'],
      ],
      { Avocado: '2', 'Boneless skinless chicken breasts': '2 + 1 lb' },
    ],
    [
      'leaves out fresh, except where it means another thing to buy',
      [
        ['1/4 cup', 'chopped fresh cilantro', 'Tacos'],
        ['2 tbsp', 'cilantro leaves', 'Curry'],
        ['1 tbsp', 'grated fresh ginger', 'Stir fry'],
        ['1 tsp', 'ginger, minced', 'Curry'],
        ['1/2 tsp', 'ground ginger', 'Cookies'],
        ['8 oz', 'fresh mozzarella', 'Caprese'],
        ['1 cup', 'mozzarella', 'Pizza'],
        ['2 tbsp', 'fresh oregano', 'Salad'],
        ['1 tsp', 'oregano', 'Chili'],
        ['1 tsp', 'dried oregano', 'Pizza'],
      ],
      {
        Cilantro: '1/4 cup + 2 tbsp',
        'Fresh mozzarella': '8 oz',
        'Fresh oregano': '2 tbsp',
        Ginger: '1 tbsp + 1 tsp',
        'Ground ginger': '1/2 tsp',
        Mozzarella: '1 cup',
        Oregano: '2 tsp',
      },
    ],
    [
      'adds up the same thing by other names',
      [
        ['3', 'scallions, thinly sliced', 'Stir fry'],
        ['2', 'green onions', 'Tacos'],
        ['1 cup', 'granulated sugar', 'Cake'],
        ['2 tbsp', 'sugar', 'Dressing'],
        ['1 tsp', 'ground cinnamon', 'Oats'],
        ['1/2 tsp', 'cinnamon', 'Cake'],
        ['1 (15 oz) can', 'chickpeas, drained', 'Curry'],
        ['1 (15 ounce) can', 'garbanzo beans', 'Salad'],
        ['1/2 cup', 'heavy cream', 'Pasta'],
        ['1 cup', 'heavy whipping cream', 'Soup'],
      ],
      {
        Chickpeas: '2 cans (15 oz)',
        'Granulated sugar': '1 cup + 2 tbsp',
        'Ground cinnamon': '1 1/2 tsp',
        'Heavy cream': '1 1/2 cups',
        Scallions: '5',
      },
    ],
    [
      'matches cheeses with or without the word cheese',
      [
        ['1 cup', 'shredded cheddar', 'Tacos'],
        ['1/2 cup', 'cheddar cheese', 'Chili'],
        ['1 cup', 'sharp cheddar cheese', 'Mac'],
        ['1/2 cup', 'grated Parmesan cheese', 'Pasta'],
        ['1/4 cup', 'freshly grated parmesan', 'Salad'],
        ['1/4 cup', 'Parmigiano-Reggiano', 'Risotto'],
        ['4 oz', 'goat cheese', 'Salad'],
        ['8 oz', 'cream cheese, softened', 'Dip'],
      ],
      {
        Cheddar: '1 1/2 cups',
        'Cream cheese': '8 oz',
        'Goat cheese': '4 oz',
        'Parmesan cheese': '1 cup',
        'Sharp cheddar cheese': '1 cup',
      },
    ],
    [
      'names the variant that does for every recipe',
      [
        ['4 tbsp', 'butter', 'Rolls'],
        ['2 tablespoons', 'unsalted butter, melted', 'Salmon'],
        ['1/2 cup', 'butter, softened', 'Cookies'],
        ['2 tbsp', 'salted butter', 'Toast'],
        ['2 tbsp', 'peanut butter', 'Noodles'],
        ['2 tablespoons', 'extra-virgin olive oil, divided', 'Salmon'],
        ['3 Tbsp', 'olive oil', 'Fajitas'],
        ['1 tbsp', 'EVOO', 'Salad'],
      ],
      {
        'Extra-virgin olive oil': '6 tbsp',
        'Peanut butter': '2 tbsp',
        'Salted butter': '2 tbsp',
        'Unsalted butter': '3/4 cup + 2 tbsp',
      },
    ],
    [
      'adds whole milk to milk, keeping other milks apart',
      [
        ['1 cup', 'whole milk', 'Pancakes'],
        ['1/2 cup', 'milk', 'Mash'],
        ['1 (13.5 oz) can', 'coconut milk', 'Curry'],
        ['1 cup', 'buttermilk', 'Biscuits'],
        ['1 cup', 'almond milk', 'Oats'],
      ],
      {
        'Almond milk': '1 cup',
        Buttermilk: '1 cup',
        'Coconut milk': '1 can (13.5 oz)',
        'Whole milk': '1 1/2 cups',
      },
    ],
    [
      'adds all-purpose flour to flour, keeping other flours apart',
      [
        ['2 cups', 'flour', 'Pancakes'],
        ['1 1/2 cups', 'all-purpose flour, sifted', 'Bread'],
        ['1 cup', 'Flour', 'Cake'],
        ['3 cups', 'bread flour', 'Pizza'],
      ],
      { 'All-purpose flour': '4 1/2 cups', 'Bread flour': '3 cups' },
    ],
    [
      'adds up black pepper however it’s written, keeping peppers apart',
      [
        ['', 'Freshly ground black pepper', 'Salmon'],
        ['1/2 tsp', 'ground black pepper', 'Chili'],
        ['1/4 tsp', 'pepper', 'Eggs'],
        ['2', 'bell peppers', 'Fajitas'],
        ['1', 'pepper, sliced', 'Stir fry'],
        ['1/4 tsp', 'cayenne pepper', 'Chili'],
        ['1/2 tsp', 'crushed red pepper', 'Pasta'],
      ],
      {
        'Bell peppers': '2',
        'Cayenne pepper': '1/4 tsp',
        'Crushed red pepper': '1/2 tsp',
        'Ground black pepper': '3/4 tsp + more',
        Pepper: '1',
      },
    ],
    [
      'reads salt and pepper in one line as both',
      [
        ['', 'Kosher salt and freshly ground black pepper, to taste', 'Salmon'],
        ['1 tsp', 'kosher salt', 'Chili'],
        ['', 'Salt and pepper', 'Eggs'],
        ['1/2 tsp', 'salt', 'Bread'],
      ],
      {
        'Ground black pepper': '',
        'Kosher salt': '1 tsp + more',
        Salt: '1/2 tsp + more',
      },
    ],
    [
      'keeps salts apart',
      [
        ['1 tsp', 'kosher salt', 'Chili'],
        ['1/2 tsp', 'salt', 'Bread'],
        ['1/4 tsp', 'fine sea salt', 'Cookies'],
        ['', 'garlic salt', 'Fries'],
      ],
      {
        'Fine sea salt': '1/4 tsp',
        'Garlic salt': '',
        'Kosher salt': '1 tsp',
        Salt: '1/2 tsp',
      },
    ],
    [
      'keeps different things to buy apart',
      [
        ['1 cup', 'milk', 'A'],
        ['1 (13.5 oz) can', 'coconut milk', 'B'],
        ['2', 'eggs', 'A'],
        ['3', 'egg whites', 'B'],
        ['2', 'large egg yolks', 'B'],
        ['1 lb', 'chicken breasts', 'A'],
        ['2 cups', 'chicken broth', 'B'],
        ['1 cup', 'chicken stock', 'B'],
        ['1 tbsp', 'chili powder', 'A'],
        ['1 tsp', 'ancho chile powder', 'B'],
        ['1', 'onion', 'A'],
        ['1', 'red onion', 'B'],
        ['2', 'shallots', 'B'],
        ['1 lb', 'ground beef', 'A'],
        ['1 lb', 'lean ground beef', 'B'],
        ['1 cup', 'brown sugar', 'A'],
        ['1/4 cup', 'light brown sugar', 'B'],
        ['2', 'sweet potatoes', 'A'],
        ['1 lb', 'potatoes', 'B'],
        ['1 tbsp', 'toasted sesame oil', 'A'],
        ['1 tbsp', 'sesame oil', 'B'],
        ['1 tsp', 'cumin seeds', 'B'],
        ['4 cups', 'cooked rice', 'A'],
        ['1 cup', 'rice', 'B'],
        ['1 tsp', 'curry leaves', 'A'],
        ['3 cups', 'baby spinach', 'A'],
        ['10 oz', 'frozen spinach', 'B'],
        ['1', 'lemon', 'A'],
        ['1 tsp', 'lemon zest', 'B'],
        ['1 jar', 'minced garlic', 'A'],
      ],
      {
        'Ancho chile powder': '1 tsp',
        'Baby spinach': '3 cups',
        'Brown sugar': '1 cup',
        'Chicken breasts': '1 lb',
        'Chicken broth': '2 cups',
        'Chicken stock': '1 cup',
        'Chili powder': '1 tbsp',
        'Coconut milk': '1 can (13.5 oz)',
        'Cooked rice': '4 cups',
        'Cumin seeds': '1 tsp',
        'Curry leaves': '1 tsp',
        'Egg whites': '3',
        Eggs: '2',
        'Frozen spinach': '10 oz',
        'Ground beef': '1 lb',
        'Large egg yolks': '2',
        'Lean ground beef': '1 lb',
        Lemon: '1',
        'Lemon zest': '1 tsp',
        'Light brown sugar': '1/4 cup',
        Milk: '1 cup',
        'Minced garlic': '1 jar',
        Onion: '1',
        Potatoes: '1 lb',
        'Red onion': '1',
        Rice: '1 cup',
        'Sesame oil': '1 tbsp',
        Shallots: '2',
        'Sweet potatoes': '2',
        'Toasted sesame oil': '1 tbsp',
      },
    ],
    [
      'writes one recipe’s lines in the unit that reads best',
      [
        ['1 lb', 'ground beef', 'Chili'],
        ['16 tbsp', 'butter', 'Chili'],
        ['4 tsp', 'chili powder', 'Chili'],
        ['1200 g', 'potatoes', 'Chili'],
      ],
      {
        Butter: '1 cup',
        'Chili powder': '4 tsp',
        'Ground beef': '1 lb',
        Potatoes: '1.2 kg',
      },
    ],
  ])('%s', (_, lines, list) => {
    expect(listed(lines)).toEqual(Object.entries(list))
  })

  it('makes a week of seven dinners into one list', () => {
    expect(listed(WEEK_LINES)).toEqual(
      Object.entries({
        'All-purpose flour': '2 tbsp',
        Avocado: '1',
        'Baby potatoes': '1 1/2 lb',
        Basil: '1/4 cup',
        'Bell peppers': '3',
        'Black beans': '2 cans (15 oz)',
        'Boneless skinless chicken breasts': '1 1/2 lb',
        'Boneless skinless chicken thighs': '1 lb',
        'Broccoli florets': '4 cups',
        Carrots: '2 + 1 lb',
        Celery: '2 stalks',
        'Cheddar cheese': '1/2 cup',
        'Chili powder': '3 tbsp',
        Cilantro: '1/4 cup',
        Cornstarch: '1 tbsp',
        'Crushed tomatoes': '1 can (28 oz)',
        'Diced tomatoes': '1 can (28 oz)',
        'Dried oregano': '1/2 tsp',
        'Dry red wine': '1/2 cup',
        'Dry ziti pasta': '1 lb',
        'Extra-virgin olive oil': '1/2 cup + 3 tbsp',
        Garlic: '14 cloves + 1 head',
        'Garlic powder': '1 tsp',
        Ginger: '1 tbsp',
        'Green beans': '12 oz',
        'Ground beef': '1 lb',
        'Ground black pepper': '1 1/2 tsp + more',
        'Ground cumin': '1 tbsp',
        'Ground pork': '1/2 lb',
        Honey: '2 tbsp',
        'Jasmine rice': '1 1/2 cups',
        'Kidney beans': '1 can (15 oz)',
        'Kosher salt': '1 tbsp + more',
        'Lean ground beef': '1 lb',
        Lemon: '1',
        'Lemon juice': '2 tbsp',
        'Lemon zest': '1 tsp',
        Lime: '1',
        'Lime juice': '2 tbsp',
        'Low-sodium chicken broth': '1 cup',
        'Low-sodium soy sauce': '1/4 cup',
        'Low-sodium vegetable broth': '2 cups',
        'Mozzarella cheese': '6 oz',
        'Parmesan cheese': '1/2 cup + 2 tbsp',
        'Parsley leaves': '2 tbsp',
        'Provolone cheese': '6 oz',
        'Red bell pepper': '1',
        'Rice vinegar': '1 tbsp',
        'Salmon fillets': '4',
        Salt: '2 tsp',
        Scallions: '3',
        'Small flour tortillas': '8',
        'Smoked paprika': '1 1/2 tsp',
        'Sour cream': '1 1/2 cups + more',
        Spaghetti: '1 lb',
        'Spaghetti sauce': '2 jars (26 oz)',
        'Sweet potato': '1',
        Thyme: '4 sprigs',
        'Toasted sesame oil': '1 tbsp',
        'Tomato paste': '2 tbsp',
        'Unsalted butter': '6 tbsp',
        'Vegetable oil': '2 tbsp',
        'Whole chicken': '1',
        'Whole milk': '1/2 cup',
        'Yellow onion': '6',
      }),
    )
  })

  // Other names for the same thing to buy, one for each of SAME_AS
  it.each([
    ['1 cup', 'granulated sugar', '2 tbsp', 'sugar'],
    ['1 cup', 'white sugar', '1/2 cup', 'sugar'],
    ['1 cup', 'granulated white sugar', '1/4 cup', 'sugar'],
    ['1 cup', 'white granulated sugar', '1/4 cup', 'sugar'],
    ['1 cup', "confectioners' sugar", '1/2 cup', 'powdered sugar'],
    ['1 cup', 'icing sugar', '1/2 cup', 'powdered sugar'],
    ['1/2 tsp', 'ground black pepper', '1/4 tsp', 'black pepper'],
    ['1 tsp', 'cracked black pepper', '1/2 tsp', 'black pepper'],
    ['1/2 tsp', 'ground pepper', '1/4 tsp', 'black pepper'],
    ['1/2 tsp', 'freshly cracked pepper', '1/2 tsp', 'black pepper'],
    ['1/4 tsp', 'cayenne pepper', 'a pinch', 'cayenne'],
    ['1/4 tsp', 'ground cayenne', '1/8 tsp', 'cayenne'],
    ['1/4 tsp', 'ground cayenne pepper', '1/8 tsp', 'cayenne'],
    ['1/2 tsp', 'crushed red pepper', '1/4 tsp', 'red pepper flakes'],
    ['1/2 tsp', 'crushed red pepper flakes', '1/4 tsp', 'red pepper flakes'],
    ['1', 'jalapeño pepper', '2', 'jalapeños'],
    ['1', 'yellow onion', '2', 'onions'],
    ['1', 'brown onion', '1', 'onion'],
    ['3', 'scallions', '2', 'green onions'],
    ['2', 'spring onions', '1', 'green onion'],
    ['1 cup', 'heavy whipping cream', '1/2 cup', 'heavy cream'],
    ['1/4 cup', 'Parmigiano-Reggiano', '1/2 cup', 'grated Parmesan cheese'],
    ['1/4 cup', 'Parmigiano', '1/2 cup', 'parmesan'],
    ['1/2 tsp', 'ground allspice', '1/4 tsp', 'allspice'],
    ['1/2 tsp', 'ground cardamom', '1/4 tsp', 'cardamom'],
    ['1 tsp', 'ground cinnamon', '1/2 tsp', 'cinnamon'],
    ['1 tsp', 'ground cumin', '1 tbsp', 'cumin'],
    ['1/4 tsp', 'ground nutmeg', '1/8 tsp', 'nutmeg'],
    ['1 tsp', 'ground turmeric', '1/2 tsp', 'turmeric'],
    ['1 tsp', 'vanilla', '1 tsp', 'pure vanilla extract'],
    ['1 tsp', 'bicarbonate of soda', '1/2 tsp', 'baking soda'],
    ['1 (15 oz) can', 'garbanzo beans', '1 (15 oz) can', 'chickpeas'],
    ['1 cup', 'garbanzos', '1 cup', 'chickpeas'],
    ['1 tbsp', 'corn starch', '2 tsp', 'cornstarch'],
    ['1', 'romaine lettuce', '1', 'romaine'],
    ['2', 'courgettes', '1', 'zucchini'],
    ['1', 'aubergine', '1', 'eggplant'],
    ['2 cups', 'rocket', '1 cup', 'arugula'],
    ['1 tsp', 'oregano', '1/2 tsp', 'dried oregano'],
    ['1/4 cup', 'fresh basil leaves', '2 tbsp', 'basil'],
    ['1/4 cup', 'cilantro leaves', '2 tbsp', 'cilantro'],
    ['2 tbsp', 'mint leaves', '1 tbsp', 'fresh mint'],
    ['2 tbsp', 'parsley leaves', '1/4 cup', 'parsley'],
    ['1 tbsp', 'rosemary leaves', '2 sprigs', 'rosemary'],
    ['6', 'sage leaves', '1 tbsp', 'sage'],
    ['1 tbsp', 'tarragon leaves', '1 tsp', 'tarragon'],
    ['1 tsp', 'thyme leaves', '4 sprigs', 'fresh thyme'],
    ['1 cup', 'all-purpose flour', '2 cups', 'flour'],
    ['1 cup', 'AP flour', '1 cup', 'flour'],
    ['200 g', 'plain flour', '100 g', 'flour'],
    ['1 cup', 'unbleached all-purpose flour', '1 cup', 'flour'],
    ['1 cup', 'unbleached flour', '1 cup', 'flour'],
    ['2 tbsp', 'unsalted butter, melted', '1/2 cup', 'butter'],
    ['1 cup', 'whole milk', '1/2 cup', 'milk'],
    ['2 tbsp', 'extra-virgin olive oil', '1 tbsp', 'olive oil'],
    ['1 tbsp', 'EVOO', '2 tbsp', 'olive oil'],
  ])('adds up %s %s with %s %s', addsUp)

  // The same thing written another way, one for each rule for names
  it.each([
    ['2', 'large eggs', '1', 'egg'],
    ['1 lb', 'Brussels sprouts', '8 oz', 'brussel sprouts'],
    ['2', 'bay leaves', '1', 'bay leaf'],
    ['2', 'jalapeños', '1', 'jalapeno'],
    ['1 cup', "confectioners' sugar", '1 cup', 'confectioner’s sugar'],
    ['1/2 cup', 'half-and-half', '1/4 cup', 'half and half'],
    ['1/4 cup', 'half & half', '1/2 cup', 'half and half'],
    ['1 cup', 'Greek yoghurt', '1/2 cup', 'greek yogurt'],
    ['1 cup', 'cheddar cheese', '1/2 cup', 'shredded cheddar'],
    ['2', 'onions (about 1 lb)', '1', 'onion'],
    ['1 tbsp', 'curry powder*', '2 tsp', 'curry powder'],
    [
      '2',
      'boneless, skinless chicken breasts',
      '1 lb',
      'boneless skinless chicken breasts, cubed',
    ],
    ['1', 'large, ripe avocado', '1', 'avocado, diced'],
    ['2 tbsp', 'olive oil plus more for drizzling', '1 tbsp', 'olive oil'],
    ['1 cup', 'chopped walnuts', '1/2 cup', 'walnuts'],
    ['1 lb', 'peeled and deveined shrimp', '1 lb', 'shrimp'],
    ['2 cups', 'cooked and shredded chicken', '1 cup', 'cooked chicken'],
    ['2 cups', 'cooked and/or shredded chicken', '1 cup', 'cooked chicken'],
    ['1/2 cup', 'toasted and chopped pecans', '1/4 cup', 'toasted pecans'],
    ['1 cup', 'ripe and/or frozen bananas', '1 cup', 'frozen bananas'],
    ['8 oz', 'pre-sliced mushrooms', '8 oz', 'mushrooms, sliced'],
    ['500 g', 'minced beef', '1 lb', 'ground beef'],
    ['2', 'very ripe bananas', '1', 'banana'],
    ['1/4 cup', 'chopped fresh cilantro', '2 tbsp', 'cilantro'],
    ['2 tbsp', 'fresh-squeezed lime juice', '1 tbsp', 'lime juice'],
    ['a few', 'sprigs of thyme', '2 sprigs', 'thyme'],
    ['', 'Pinch of salt', '1 tsp', 'salt'],
    ['2', 'celery ribs', '3 stalks', 'celery'],
    ['2', 'ribs of celery', '1 stalk', 'celery'],
    ['2', 'garlic cloves', '3 cloves', 'garlic'],
    ['1/4 tsp', 'pepper', '1/2 tsp', 'black pepper'],
    ['to taste', 'pepper', '1/2 tsp', 'black pepper'],
  ])('adds up %s %s with %s %s', addsUp)

  // Things that only sound alike
  it.each([
    // A fresh bulb isn't a jar
    ['3 cloves', 'garlic', '1 tsp', 'garlic powder'],
    ['2 cloves', 'garlic, minced', '1 jar', 'minced garlic'],
    // Other milks are other products
    ['1 cup', 'milk', '1 (13.5 oz) can', 'coconut milk'],
    ['1 cup', 'whole milk', '1 cup', 'buttermilk'],
    // Whites come in cartons
    ['2', 'eggs', '3', 'egg whites'],
    // Broth or stock is the cook's choice, and the meat is another thing
    ['2 cups', 'chicken broth', '1 cup', 'chicken stock'],
    ['1 lb', 'chicken', '2 cups', 'chicken broth'],
    // Other cuts and packs
    ['1 lb', 'chicken breasts', '1 lb', 'boneless skinless chicken breasts'],
    ['1 lb', 'chicken thighs', '1', 'whole chicken'],
    ['1 lb', 'ground beef', '1 lb', 'lean ground beef'],
    ['1 lb', 'ground turkey', '1 lb', 'turkey'],
    // Minced meat is ground meat, as UK recipes call it
    ['500 g', 'minced lamb', '800 g', 'lamb, diced'],
    // Kosher salt is about half as salty by volume
    ['1 tsp', 'salt', '1 tsp', 'kosher salt'],
    ['1 tsp', 'sea salt', '1/2 tsp', 'fine sea salt'],
    ['1 tsp', 'salt', '1 tsp', 'garlic salt'],
    ['1/2 cup', 'butter', '2 tbsp', 'salted butter'],
    ['2 tbsp', 'butter', '2 tbsp', 'peanut butter'],
    ['2 cups', 'flour', '3 cups', 'bread flour'],
    ['1 cup', 'all-purpose flour', '8', 'flour tortillas'],
    ['1 cup', 'sugar', '1 cup', 'brown sugar'],
    ['1 cup', 'brown sugar', '1/2 cup', 'light brown sugar'],
    ['1', 'onion', '1', 'red onion'],
    ['1', 'onion', '2', 'green onions'],
    // A pepper counted is a bell pepper, as recipes from the UK call them
    ['1', 'pepper, sliced', '1/2 tsp', 'black pepper'],
    ['2', 'bell peppers', '1/4 tsp', 'cayenne pepper'],
    // A US blend, and pure ground chile
    ['1 tbsp', 'chili powder', '1 tsp', 'chile powder'],
    ['1 tbsp', 'grated fresh ginger', '1/2 tsp', 'ground ginger'],
    ['1 tsp', 'cumin', '1 tsp', 'cumin seeds'],
    ['1 tsp', 'turmeric', '1 tbsp', 'fresh turmeric'],
    ['1 tsp', 'cinnamon', '2', 'cinnamon sticks'],
    ['8 oz', 'fresh mozzarella', '1 cup', 'mozzarella'],
    ['1 cup', 'fresh breadcrumbs', '1/2 cup', 'breadcrumbs'],
    ['1 tsp', 'dried thyme', '2 sprigs', 'thyme'],
    // Canned tomatoes are bought cut, or crushed
    ['1 (14.5 oz) can', 'diced tomatoes', '2', 'tomatoes, diced'],
    ['1 (28 oz) can', 'crushed tomatoes', '2', 'tomatoes'],
    ['2 tbsp', 'tomato paste', '2', 'tomatoes'],
    ['1 cup', 'cherry tomatoes', '2', 'tomatoes'],
    ['1 tbsp', 'toasted sesame oil', '1 tbsp', 'sesame oil'],
    ['2 tbsp', 'vegetable oil', '2 tbsp', 'olive oil'],
    // Cooked cups aren't dry cups
    ['4 cups', 'cooked rice', '1 cup', 'rice'],
    ['1 1/2 cups', 'jasmine rice', '1 cup', 'rice'],
    ['3 cups', 'baby spinach', '1 lb', 'spinach'],
    ['10 oz', 'frozen spinach', '1 lb', 'spinach'],
    // Juice comes bottled, and one lemon may give both
    ['1', 'lemon', '2 tbsp', 'lemon juice'],
    ['1', 'lemon', '1 tsp', 'lemon zest'],
    ['8 oz', 'cream cheese', '4 oz', 'goat cheese'],
    ['1 cup', 'heavy cream', '1 cup', 'sour cream'],
    ['1/2 cup', 'half and half', '1/2 cup', 'heavy cream'],
    ['1 cup', 'sharp cheddar cheese', '1 cup', 'cheddar'],
    ['1 tsp', 'curry leaves', '1 tbsp', 'curry'],
    ['4', 'lime leaves', '1', 'lime'],
    // In the US, coriander is the ground seed
    ['1 tsp', 'coriander', '1/4 cup', 'cilantro'],
  ])('keeps %s %s apart from %s %s', (quantityA, nameA, quantityB, nameB) => {
    expect(
      shoppingItems([
        ...from('Soup', [quantityA, nameA]),
        ...from('Stew', [quantityB, nameB]),
      ]),
    ).toHaveLength(2)
  })

  // Amounts with no reliable factor between them, or packages of other sizes
  it.each([
    ['1 (15 oz) can', '1 (28 oz) can', '1 can (15 oz) + 1 can (28 oz)'],
    ['1 (14 oz) can', '1 (400g) tin', '1 can (14 oz) + 1 can (400 g)'],
    ['1 (14 oz) can', '1 can', '1 can (14 oz) + 1 can'],
    ['8 oz', '8 fl oz', '8 oz + 8 fl oz'],
    ['1 cup', '120 g', '1 cup + 120 g'],
    ['1 lb', '200 g', '1 lb + 200 g'],
    ['3 cloves', '1 head', '3 cloves + 1 head'],
    ['1 stick', '4 tbsp', '1 stick + 4 tbsp'],
    ['a pinch', '1/8 tsp', '1 pinch + 1/8 tsp'],
    ['1', '1 cup', '1 + 1 cup'],
  ])('keeps %s and %s apart, as %s', (quantityA, quantityB, amount) => {
    expect(
      amounts(
        ...from('Soup', [quantityA, 'x']),
        ...from('Stew', [quantityB, 'x']),
      ),
    ).toEqual({ X: amount })
  })

  it('keys every name on the list back to its key', () => {
    const items = shoppingItems(week)

    expect(items.map(item => listKey(item.name))).toEqual(
      items.map(item => item.key),
    )
  })

  it('keys each dish’s things to buy as the whole list does', () => {
    const keys = shoppingItems(week).map(item => item.key)
    const dishKeys = Object.keys(WEEK).flatMap(recipe =>
      shoppingItems(week.filter(line => line.recipe === recipe)).map(
        item => item.key,
      ),
    )

    expect(keys).toEqual(expect.arrayContaining(dishKeys))
  })

  it.each([...new Set(SAME_AS.values())])('keys %s as itself', key => {
    expect(listKey(key)).toBe(key)
  })

  // What pairs with the pantry, while the list keeps these apart
  it.each([
    // Each qualifier goes, as many as a name starts with
    ['Bone-in chicken thighs', 'chicken thigh'],
    ['Skin-on salmon fillets', 'salmon fillet'],
    ['Boneless, skinless chicken breasts', 'chicken breast'],
    ['Extra-lean ground beef', 'ground beef'],
    ['Lean ground beef', 'ground beef'],
    ['Low-sodium chicken broth', 'chicken broth'],
    ['Reduced-sodium soy sauce', 'soy sauce'],
    ['Full-fat coconut milk', 'coconut milk'],
    ['Plain yogurt', 'yogurt'],
    ['Long-grain rice', 'rice'],
    ['Sharp cheddar cheese', 'cheddar'],
    ['Baby spinach', 'spinach'],
    ['Shredded mozzarella', 'mozzarella'],
    ['Grated parmesan', 'parmesan'],
    // Kinds of salt are salt, but salts with something in them or less
    // sodium aren't, as low-sodium salt is a salt substitute
    ['Kosher salt', 'salt'],
    ['Flaky sea salt', 'salt'],
    ['Garlic salt', 'garlic salt'],
    ['Celery salt', 'celery salt'],
    ['Low-sodium sea salt', 'low sodium sea salt'],
    // Another thing all the same, and with more words
    ['Baby corn', 'baby corn'],
    ['Baby corn cobs', 'baby corn cob'],
    ['Baby sweetcorn', 'baby sweetcorn'],
    ['Baby mozzarella', 'baby mozzarella'],
    ['Shredded chicken', 'shredded chicken'],
    // Words that change what an amount means, or won't do for fresh
    ['Cooked rice', 'cooked rice'],
    ['Dried thyme', 'dried thyme'],
    ['Canned tomatoes', 'canned tomato'],
    ['Frozen peas', 'frozen pea'],
    // Then named as other names for the same thing are
    ['Shredded parmigiano reggiano', 'parmesan'],
    ['Baby rocket', 'arugula'],
  ])('pairs %s with the pantry as %s, its own match', (name, match) => {
    expect(matchKey(listKey(name))).toBe(match)
    expect(matchKey(match)).toBe(match)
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

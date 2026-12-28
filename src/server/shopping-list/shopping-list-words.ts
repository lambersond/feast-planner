// The words the shopping list reads ingredients by: words that don't change
// what to buy, and other names for the same thing. Its units are shared, in
// @/constants/units

// Amounts that only say some is needed
export const SOME_WORDS = [
  'to taste',
  'as needed',
  'as desired',
  'if desired',
  'optional',
  'to serve',
  'to garnish',
  'for serving',
  'for garnish',
  'for garnishing',
  'for topping',
  'for drizzling',
  'for greasing',
  'for dusting',
  'for frying',
]

// Notes recipes put after a name, as in "olive oil plus more for drizzling"
export const NOTE_WORDS = [
  'plus more',
  'plus extra',
  'to taste',
  'as needed',
  'if needed',
  'if desired',
  'optional',
  'for serving',
  'for garnish',
  'for garnishing',
  'for topping',
  'for drizzling',
  'for greasing',
  'for dusting',
  'for frying',
  'for brushing',
]

// Words about how to cut it, which don't change what to buy, unless it's
// bought cut, as diced tomatoes are in a can
export const CUT_WORDS = [
  'chopped',
  'diced',
  'minced',
  'sliced',
  'grated',
  'shredded',
  'cubed',
  'halved',
  'quartered',
]

// Other words about readying it, or how good it is, which never do. Toasted,
// crushed, ground, dried and the like make it another thing to buy.
export const PREPARATION_WORDS = [
  'finely',
  'roughly',
  'coarsely',
  'thinly',
  'freshly',
  'peeled',
  'softened',
  'melted',
  'beaten',
  'divided',
  'packed',
  'firmly',
  'lightly',
  'loosely',
  'squeezed',
  'crumbled',
  'drained',
  'rinsed',
  'trimmed',
  'pitted',
  'cored',
  'deveined',
  'julienned',
  'smashed',
  'sifted',
  'uncooked',
  'zested',
  'juiced',
  'pure',
  'ripe',
  'very',
]

// Words that describe it, which a comma can follow, as in "boneless, skinless
// chicken breasts"
export const DESCRIPTORS = new Set([
  'large',
  'medium',
  'small',
  'extra-large',
  'extra',
  'jumbo',
  ...CUT_WORDS,
  ...PREPARATION_WORDS,
  'fresh',
  'boneless',
  'skinless',
  'bone-in',
  'skin-on',
  'and',
])

// Things that are another thing to buy fresh, as fresh mozzarella and fresh
// pasta are, so "fresh" stays in their names
export const FRESH_KEPT_WORDS = [
  'mozzarella',
  'burrata',
  'pasta',
  'noodle',
  'noodles',
  'fettuccine',
  'linguine',
  'lasagna',
  'ravioli',
  'tortellini',
  'gnocchi',
  'yeast',
  'breadcrumb',
  'breadcrumbs',
  // Bread crumbs too
  'crumb',
  'crumbs',
  'chorizo',
  'corn',
  'pea',
  'peas',
  'oregano',
  'turmeric',
  'horseradish',
  'salsa',
  'ham',
  'coconut',
  'bay',
]

// Plurals the rules for the rest get wrong
export const IRREGULAR = new Map(
  Object.entries({
    leaves: 'leaf',
    loaves: 'loaf',
    halves: 'half',
    calves: 'calf',
    knives: 'knife',
    cookies: 'cookie',
    brownies: 'brownie',
    veggies: 'veggie',
    smoothies: 'smoothie',
    chilies: 'chili',
    chillies: 'chilli',
    quiches: 'quiche',
    brioches: 'brioche',
    pierogies: 'pierogi',
  }),
)

// Other spellings of a word
export const SPELLINGS = new Map(
  Object.entries({ yoghurt: 'yogurt', yoghourt: 'yogurt' }),
)

// Cheeses named the same with the word "cheese" or without. Cream, cottage,
// goat and blue cheese aren't, as they'd be another thing without it.
export const CHEESES = new Set([
  'asiago',
  'brie',
  'burrata',
  'camembert',
  'cheddar',
  'colby',
  'cotija',
  'emmental',
  'feta',
  'fontina',
  'gorgonzola',
  'gouda',
  'gruyere',
  'halloumi',
  'havarti',
  'jack',
  'manchego',
  'mascarpone',
  'mozzarella',
  'muenster',
  'paneer',
  'parmesan',
  'pecorino',
  'provolone',
  'reggiano',
  'ricotta',
  'romano',
  'swiss',
])

/**
 * Other names for the same thing to buy, by key. Only a whole key matches,
 * so coconut milk is never milk.
 */
export const SAME_AS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    'granulated sugar': 'sugar',
    'white sugar': 'sugar',
    'granulated white sugar': 'sugar',
    'white granulated sugar': 'sugar',
    'confectioner sugar': 'powdered sugar',
    'icing sugar': 'powdered sugar',
    'ground black pepper': 'black pepper',
    'cracked black pepper': 'black pepper',
    'ground pepper': 'black pepper',
    'cracked pepper': 'black pepper',
    'cayenne pepper': 'cayenne',
    'ground cayenne': 'cayenne',
    'ground cayenne pepper': 'cayenne',
    'crushed red pepper': 'red pepper flake',
    'crushed red pepper flake': 'red pepper flake',
    'jalapeno pepper': 'jalapeno',
    'yellow onion': 'onion',
    'brown onion': 'onion',
    scallion: 'green onion',
    'spring onion': 'green onion',
    'heavy whipping cream': 'heavy cream',
    'parmigiano reggiano': 'parmesan',
    parmigiano: 'parmesan',
    'ground allspice': 'allspice',
    'ground cardamom': 'cardamom',
    'ground cinnamon': 'cinnamon',
    'ground cumin': 'cumin',
    'ground nutmeg': 'nutmeg',
    'ground turmeric': 'turmeric',
    vanilla: 'vanilla extract',
    'bicarbonate of soda': 'baking soda',
    'garbanzo bean': 'chickpea',
    garbanzo: 'chickpea',
    'corn starch': 'cornstarch',
    'romaine lettuce': 'romaine',
    courgette: 'zucchini',
    aubergine: 'eggplant',
    rocket: 'arugula',
    // Oregano on its own is dried, as recipes name fresh oregano
    oregano: 'dried oregano',
    'basil leaf': 'basil',
    'cilantro leaf': 'cilantro',
    'mint leaf': 'mint',
    'parsley leaf': 'parsley',
    'rosemary leaf': 'rosemary',
    'sage leaf': 'sage',
    'tarragon leaf': 'tarragon',
    'thyme leaf': 'thyme',
    // Variants that do for every recipe, so they're bought by that name
    'all purpose flour': 'flour',
    'ap flour': 'flour',
    'plain flour': 'flour',
    'unbleached all purpose flour': 'flour',
    'unbleached flour': 'flour',
    'unsalted butter': 'butter',
    'whole milk': 'milk',
    'extra virgin olive oil': 'olive oil',
    evoo: 'olive oil',
  }),
)

// The words below only pair the list's lines with the pantry's things. The
// list keeps them in its keys, as it adds amounts up by key and keeps these
// apart: kosher salt is about half as salty by volume.

// Kinds of salt, which are salt to have at home. Garlic, celery and onion
// salt aren't kinds, so they keep their names.
export const SALT_KINDS = [
  'coarse',
  'fine',
  'flaky',
  'iodized',
  'kosher',
  'sea',
  'table',
]

// Words a key starts with, as keys write them, that don't make it another
// thing to have at home: boneless chicken breasts are chicken breasts. Never
// "cooked", as 2 cups of cooked rice isn't 2 cups of rice, nor "dried", as
// dried herbs are stronger, nor "canned" or "frozen", as canned tomatoes and
// frozen spinach won't do where a recipe wants fresh ones.
export const QUALIFIERS = [
  'bone in',
  'skin on',
  'boneless',
  'skinless',
  'extra lean',
  'lean',
  'low sodium',
  'reduced sodium',
  'full fat',
  'plain',
  'long grain',
  'sharp',
  'baby',
  // Recipe lines lose these already, unless measured in packages, but the
  // pantry's names keep them, as "Shredded cheddar" does
  'shredded',
  'grated',
]

// Keys a qualifier starts that are another thing all the same, as keys
// write them, and keys that start with one and more words, as "baby corn
// cob": baby corn by its other names too; the baby onions, tomatoes,
// broccoli, mozzarella, clams and chickens that are pearl onions, cherry
// tomatoes, broccolini, bocconcini, canned clams and poussins; meat bought
// cooked and shredded, hash browns, the cereal and dried coconut; and
// plain chocolate, which is dark chocolate in the UK.
export const KEEP_WHOLE = [
  'baby corn',
  'baby sweetcorn',
  'baby sweet corn',
  'baby onion',
  'baby tomato',
  'baby broccoli',
  'baby mozzarella',
  'baby clam',
  'baby chicken',
  'shredded chicken',
  'shredded pork',
  'shredded beef',
  'shredded potato',
  'shredded wheat',
  'shredded coconut',
  'grated coconut',
  'plain chocolate',
]

// What to buy when a recipe names the variant, since it does for every recipe
export const PREFERRED = new Map(
  Object.entries({
    flour: 'All-purpose flour',
    butter: 'Unsalted butter',
    milk: 'Whole milk',
    'olive oil': 'Extra-virgin olive oil',
  }),
)

/** @jest-environment node */
import {
  countRecipes,
  suggestionsFrom,
} from '@/components/pantry-suggestions/utils'
import { pantryKey } from '@/server/pantry/pantry'
import { recipeNeeds } from '@/server/pantry/recipe-needs'
import { matchKey } from '@/server/shopping-list'
import type { PantryItem, RecipeSummary } from '@/schemas/types'
import type { RecipeLine } from '@/server/pantry/types'

// The worked example of the pantry suggestions plan: its sample library
// and pantry, through what the server says each recipe needs, to what the
// browser suggests from them, and in what order

// Monday, December 28, 2026
const TODAY = '2026-12-28'

// The pantry as people type it, keyed and matched as the API gives it,
// with what's always here and when things expire
const PANTRY: [string, Partial<PantryItem>?][] = [
  ['Bell peppers'],
  ['Black beans'],
  ['Butter', { always: true }],
  ['Chicken broth'],
  ['Chicken thighs', { expiresOn: '2026-12-30' }],
  ['Crushed tomatoes'],
  ['Eggs', { expiresOn: '2027-01-12' }],
  ['Feta', { expiresOn: '2026-12-31' }],
  ['Flour tortillas'],
  ['Garlic', { always: true }],
  ['Lemons'],
  ['Olive oil', { always: true }],
  ['Onions'],
  ['Parmesan'],
  ['Pepper', { always: true }],
  ['Rice'],
  ['Salt', { always: true }],
  ['Shredded cheddar'],
  ['Spaghetti'],
  ['Spinach', { expiresOn: '2026-12-29' }],
]

const items = PANTRY.map(([name, more], index): PantryItem => {
  const key = pantryKey(name)
  return {
    id: index + 1,
    name,
    key,
    match: matchKey(key),
    seenOn: TODAY,
    ...more,
  }
})

// A line as a recipe site writes it: its amount, then what it is
const line = (quantity: string, name: string, section?: string) =>
  ({ quantity, name, section }) satisfies RecipeLine

// The library of 9, each with its lines
const LIBRARY: [string, RecipeLine[]][] = [
  [
    'Spinach and Feta Omelette',
    [
      line('3', 'large eggs'),
      line('1 cup', 'baby spinach, roughly chopped'),
      line('1/4 cup', 'crumbled feta cheese'),
      line('1 tablespoon', 'unsalted butter'),
      line('', 'Kosher salt and freshly ground black pepper, to taste'),
    ],
  ],
  [
    'Lemon Garlic Chicken with Rice',
    [
      line('2 lbs', 'boneless, skinless chicken thighs'),
      line('2 tablespoons', 'extra-virgin olive oil'),
      line('4 cloves', 'garlic, minced'),
      line('1/4 cup', 'fresh lemon juice (from 2 lemons)'),
      line('1 1/2 cups', 'long-grain rice'),
      line('3 cups', 'low-sodium chicken broth'),
      line('1 teaspoon', 'dried oregano'),
      line('1 teaspoon', 'kosher salt'),
      line('1/2 teaspoon', 'freshly ground black pepper'),
      line('', 'Chopped fresh parsley, for serving'),
    ],
  ],
  [
    'Shakshuka',
    [
      line('2 tablespoons', 'extra-virgin olive oil'),
      line('1 medium', 'yellow onion, diced'),
      line('1', 'red bell pepper, seeded and diced'),
      line('3', 'garlic cloves, minced'),
      line('1 teaspoon', 'ground cumin'),
      line('1 teaspoon', 'smoked paprika'),
      line('1 (28 oz) can', 'crushed tomatoes'),
      line('6', 'large eggs'),
      line('1/2 cup', 'crumbled feta cheese'),
      line('', 'Kosher salt and freshly ground black pepper'),
      line('', 'Chopped fresh cilantro, for serving'),
    ],
  ],
  [
    'Spaghetti Pomodoro',
    [
      line('12 oz', 'spaghetti'),
      line('1/4 cup', 'extra-virgin olive oil'),
      line('4 cloves', 'garlic, thinly sliced'),
      line('1 (28 oz) can', 'crushed tomatoes'),
      line('1/2 teaspoon', 'kosher salt'),
      line('1/2 cup', 'freshly grated Parmigiano-Reggiano'),
      line('1 cup', 'fresh basil leaves, torn'),
    ],
  ],
  [
    'Black Bean Quesadillas',
    [
      line('4 large', 'flour tortillas'),
      line('1 (15 oz) can', 'black beans, rinsed and drained'),
      line('2 cups', 'shredded sharp cheddar cheese'),
      line('1/2 cup', 'frozen corn, thawed'),
      line('1 teaspoon', 'ground cumin'),
      line('1 tablespoon', 'olive oil'),
      line('', 'Salsa, for serving'),
      line('', 'Sour cream, for serving'),
    ],
  ],
  [
    'Weeknight Beef Chili',
    [
      line('1 tablespoon', 'olive oil'),
      line('1 lb', 'lean ground beef'),
      line('1 large', 'onion, diced'),
      line('3 cloves', 'garlic, minced'),
      line('2 tablespoons', 'chili powder'),
      line('1 teaspoon', 'ground cumin'),
      line('1 (15 oz) can', 'black beans, drained'),
      line('1 (28 oz) can', 'crushed tomatoes'),
      line('1 cup', 'water'),
      line('1 teaspoon', 'kosher salt'),
      line('1 cup', 'shredded cheddar cheese', 'For serving:'),
      line('1/2 cup', 'sour cream', 'For serving:'),
    ],
  ],
  [
    'Saag Paneer',
    [
      line('1 lb', 'fresh spinach'),
      line('2 tablespoons', 'ghee'),
      line('8 oz', 'paneer, cubed'),
      line('1 medium', 'yellow onion, finely chopped'),
      line('3 cloves', 'garlic, minced'),
      line('1 tablespoon', 'grated fresh ginger'),
      line('1 teaspoon', 'garam masala'),
      line('1/2 cup', 'heavy cream'),
      line('1 teaspoon', 'kosher salt'),
    ],
  ],
  [
    'Banana Bread',
    [
      line('3', 'ripe bananas, mashed'),
      line('1/3 cup', 'unsalted butter, melted'),
      line('3/4 cup', 'packed light brown sugar'),
      line('1 large', 'egg, beaten'),
      line('1 teaspoon', 'pure vanilla extract'),
      line('1 teaspoon', 'baking soda'),
      line('', 'Pinch of kosher salt'),
      line('1 1/2 cups', 'all-purpose flour'),
    ],
  ],
  ['Grandma’s Pot Roast', []],
]

const library = LIBRARY.map(([title], index): RecipeSummary => ({
  id: index + 1,
  authorId: 1,
  title,
  tags: [],
  sourceUrl: '',
  sourceName: '',
  imageUrl: '',
  public: false,
  prepTime: 0,
  cookTime: 0,
  totalTime: 30,
}))

// What the server gives for the library, as getRecipeNeeds does
const needs = LIBRARY.map(([, lines], index) => ({
  recipeId: index + 1,
  listed: lines.length > 0,
  needs: recipeNeeds(lines),
}))

it('suggests the recipes of the worked example, in its order, with what each has and needs', () => {
  const counted = countRecipes(needs, library, items, TODAY)
  const suggestions = suggestionsFrom(counted)

  expect(
    suggestions.map(({ recipe, atHome, needed, missing, soon }) => [
      recipe.title,
      `${atHome} of ${needed}`,
      missing.map(({ name }) => name),
      soon.map(({ name }) => name),
    ]),
  ).toEqual([
    ['Spinach and Feta Omelette', '6 of 6', [], ['Spinach', 'Feta']],
    [
      'Lemon Garlic Chicken with Rice',
      '7 of 9',
      ['Dried oregano', 'Lemon juice'],
      ['Chicken thighs'],
    ],
    [
      'Shakshuka',
      '8 of 11',
      ['Ground cumin', 'Red bell pepper', 'Smoked paprika'],
      ['Feta'],
    ],
    ['Spaghetti Pomodoro', '6 of 7', ['Basil leaves'], []],
    ['Black Bean Quesadillas', '4 of 6', ['Frozen corn', 'Ground cumin'], []],
    [
      'Weeknight Beef Chili',
      '6 of 9',
      ['Chili powder', 'Ground cumin', 'Lean ground beef'],
      [],
    ],
  ])

  // Left out: needing more than 3 things, and with no ingredients
  expect(
    counted
      .filter(counts => !suggestions.includes(counts))
      .map(({ recipe, atHome, needed }) => [
        recipe.title,
        `${atHome} of ${needed}`,
      ]),
  ).toEqual([
    ['Saag Paneer', '4 of 9'],
    ['Banana Bread', '3 of 8'],
    ['Grandma’s Pot Roast', '0 of 0'],
  ])
})

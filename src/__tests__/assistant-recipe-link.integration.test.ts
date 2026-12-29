/** @jest-environment node */
import { readAssistantLink } from '@/components/recipe/recipe-from-assistant/utils'
// Not the folder's index, which brings React components with it
import { importedFromAssistant } from '@/components/recipe/recipe-import/assistant-recipe'
import {
  type AssistantRecipe,
  assistantRecipeSchema,
} from '@/schemas/assistant-recipe-schema'
import { measuredRecipeFormSchema } from '@/schemas/recipe-schema'
import { problemsOf, tidyRecipe } from '@/server/recipe-connector/check-recipe'
import { recipeLinkFor } from '@/server/recipe-connector/recipe-link'

jest.mock('server-only', () => ({}))

// The path from the recipe checker's tools, through the link, to the
// review's Save: what the checker passes reads back whole, and the review
// takes it as it is; what the review would block, the checker refuses

const SMALL: AssistantRecipe = {
  title: 'Garlic Butter Toast',
  description: 'Quick garlic toast for soup night.',
  servings: 4,
  prepMinutes: 5,
  cookMinutes: 6,
  labels: ['side', 'quick'],
  ingredients: [
    { amount: '8 slices', name: 'crusty bread' },
    { amount: '4 tbsp', name: 'butter, softened' },
    { amount: '2 cloves', name: 'garlic, minced' },
    { amount: '1 tbsp', name: 'fresh parsley, chopped' },
  ],
  steps: [
    { text: 'Heat the oven to 425°F.' },
    {
      text: 'Mix the butter, garlic and parsley, then spread it on one side of each slice.',
    },
    {
      text: 'Bake on a sheet pan for 5 to 6 minutes, until the edges are golden.',
    },
  ],
}

const STEW = 'For the stew'
const DUMPLINGS = 'For the dumplings'

const TYPICAL: AssistantRecipe = {
  title: "Grandma's Chicken and Dumplings",
  description: 'Thick, creamy broth with fluffy drop dumplings.',
  servings: 6,
  prepMinutes: 25,
  cookMinutes: 75,
  labels: ['dinner', 'comfort food'],
  ingredients: [
    ['3 lb', 'bone-in chicken thighs', STEW],
    ['8 cups', 'chicken broth', STEW],
    ['1', 'yellow onion, diced', STEW],
    ['3', 'carrots, sliced', STEW],
    ['3 stalks', 'celery, sliced', STEW],
    ['2 cloves', 'garlic, minced', STEW],
    ['1 tsp', 'dried thyme', STEW],
    ['2', 'bay leaves', STEW],
    ['1/2 cup', 'heavy cream', STEW],
    ['to taste', 'salt and black pepper', STEW],
    ['2 cups', 'all-purpose flour', DUMPLINGS],
    ['1 tbsp', 'baking powder', DUMPLINGS],
    ['1 tsp', 'salt', DUMPLINGS],
    ['3 tbsp', 'cold butter, cubed', DUMPLINGS],
    ['3/4 cup', 'whole milk', DUMPLINGS],
  ].map(([amount, name, section]) => ({ amount, name, section })),
  steps: [
    [STEW, 'Bring the chicken, broth, vegetables and herbs to a boil.'],
    [STEW, 'Cover and simmer for 45 minutes, until the chicken is tender.'],
    [STEW, 'Shred the chicken, throwing away the skin and bones.'],
    [STEW, 'Take out the bay leaves and stir in the cream and chicken.'],
    [
      DUMPLINGS,
      'Whisk the flour, baking powder and salt, then cut in the butter.',
    ],
    [DUMPLINGS, 'Stir in the milk just until a sticky dough forms.'],
    [DUMPLINGS, 'Drop spoonfuls onto the stew, cover and cook for 15 minutes.'],
    [DUMPLINGS, 'Check that a dumpling is cooked through, then serve hot.'],
  ].map(([section, text]) => ({ text, section })),
}

const PARTS = ['Brine', 'Turkey', 'Stuffing', 'Gravy']

// As long as a holiday dinner: 35 ingredients and 25 steps, in four parts
const LONG: AssistantRecipe = {
  title: 'Brined Roast Turkey with Sausage Stuffing and Gravy',
  servings: 12,
  prepMinutes: 60,
  cookMinutes: 240,
  totalMinutes: 1380,
  labels: ['dinner', 'holiday'],
  ingredients: Array.from({ length: 35 }, (_, index) => ({
    amount: `${index + 1} tbsp`,
    name: `ingredient number ${index + 1}, chopped`,
    section: PARTS[index % PARTS.length],
  })),
  steps: Array.from({ length: 25 }, (_, index) => ({
    text: `Step ${index + 1}: cook the part until it's done, about ${index + 5} minutes.`,
    section: PARTS[index % PARTS.length],
  })),
}

// Metric, in °C, with salt "to taste" in its name and no amount of its own
const METRIC: AssistantRecipe = {
  title: 'Victoria Sponge',
  servings: 8,
  prepMinutes: 20,
  cookMinutes: 25,
  labels: ['dessert'],
  ingredients: [
    { amount: '200 g', name: 'unsalted butter, softened' },
    { amount: '200 g', name: 'caster sugar' },
    { amount: '4', name: 'large eggs' },
    { amount: '200 g', name: 'self-raising flour' },
    { name: 'salt, to taste' },
    { amount: '150 ml', name: 'double cream', section: 'Filling' },
    { amount: '4 tbsp', name: 'raspberry jam', section: 'Filling' },
  ],
  steps: [
    { text: 'Heat the oven to 180°C and line two 20 cm tins.' },
    {
      text: 'Beat the butter and sugar, then the eggs, then fold in the flour.',
    },
    { text: 'Bake for 25 minutes, then cool on a rack.' },
    {
      text: 'Sandwich the cakes with the jam and whipped cream.',
      section: 'Filling',
    },
  ],
}

const SAMPLES = [
  ['small', SMALL],
  ['typical', TYPICAL],
  ['long', LONG],
  ['metric', METRIC],
] as const

// What the checker passes on, as the send tool tidies it
function checked(sample: AssistantRecipe) {
  return tidyRecipe(assistantRecipeSchema.parse(sample))
}

// The recipe the review opens from the link the send tool makes
async function reviewed(recipe: AssistantRecipe) {
  const link = new URL(await recipeLinkFor(recipe))
  const read = await readAssistantLink(link.hash.slice('#r='.length))
  return read && importedFromAssistant(read)
}

describe('a recipe from an assistant, from the checker to the review', () => {
  it.each(SAMPLES)(
    'opens the %s recipe whole, ready to save',
    async (_, sample) => {
      const recipe = checked(sample)
      expect(problemsOf(recipe)).toEqual([])

      const imported = await reviewed(recipe)

      expect(imported).toMatchObject({ found: true, readFrom: 'assistant' })
      expect(imported?.recipe).toEqual({
        title: sample.title,
        description: sample.description ?? '',
        sourceUrl: '',
        sourceName: '',
        imageUrl: '',
        prepTime: sample.prepMinutes ?? 0,
        cookTime: sample.cookMinutes ?? 0,
        totalTime: sample.totalMinutes ?? 0,
        calories: 0,
        servings: sample.servings,
        tags: ['ai drafted', ...(sample.labels ?? [])],
        ingredients: sample.ingredients?.map(({ amount, name, section }) => ({
          quantity: amount ?? '',
          name,
          section,
        })),
        steps: sample.steps?.map(({ text, section }) => ({ text, section })),
        public: false,
      })
      // The review's own rule for Save
      expect(measuredRecipeFormSchema.safeParse(imported?.recipe).success).toBe(
        true,
      )
    },
  )

  it.each(SAMPLES)(
    'refuses the %s recipe with an ingredient the review would block for its amount',
    async (_, sample) => {
      const [first, ...rest] = sample.ingredients ?? []
      const recipe = checked({
        ...sample,
        ingredients: [{ ...first, amount: undefined }, ...rest],
      })

      const imported = await reviewed(recipe)

      expect(measuredRecipeFormSchema.safeParse(imported?.recipe).success).toBe(
        false,
      )
      expect(problemsOf(recipe).map(({ code }) => code)).toEqual(['no-amounts'])
    },
  )
})

import { readPastedRecipe, servingsOf, tagsOf } from './read-pasted-recipe'
import { RECIPE_PROMPT } from './recipe-prompt'
import {
  boldRun,
  CHAT_LINE_TITLE,
  CHAT_ONLY,
  CHATGPT_MARKDOWN,
  FLATTENED,
  GEMINI_MARKDOWN,
  INGREDIENTS_ONLY,
  jsonParagraph,
  linkBrackets,
  listTitles,
  LONG_JSON_STEP,
  longLines,
  LONG_METHOD_LINE,
  longParagraph,
  MANY_INGREDIENTS,
  MANY_STEPS,
  NO_TITLES,
  OUR_FORMAT_SELECTION_COPY,
  OUR_FORMAT_WITH_CHAT,
  OUR_JSON,
  promptFirstRun,
  PROMPT_THEN_QUESTION,
  RECAP_THEN_QUESTIONS,
  ROLLS_AND_FROSTING,
  SCHEMA_ORG_FENCE,
  SELECTION_COPY,
  shortLines,
  SOFT_BREAK_COPY,
  STEPS_ONLY,
  TRUNCATED_PROMPT_CHAT,
  JOINED_PROMPT_CHAT,
  TWO_VERSIONS,
  unnumberedLines,
  WHOLE_CHAT,
} from './samples'
import { PAGE_LIMITS } from '@/constants'
import type { PasteReading, RecipeReading } from './types'

const TOAST = `Ingredients:
- 2 slices bread
- 1 tbsp butter

Steps:
1. Toast the bread until golden.
2. Spread with the butter.`

function recipeReading(reading: PasteReading): RecipeReading {
  if (reading.kind !== 'recipe') {
    throw new Error(`Expected a recipe, got ${JSON.stringify(reading)}`)
  }
  return reading
}

// How many times longer the reader may take on a text than on a quarter of
// it: twice the 4 times of a time in step with its size, and half the 16
// times of one that grows with its square
const MAX_GROWTH = 8
// A time shorter than this, which is mostly noise, counts as this
const LEAST_TIME_MS = 10
const READS = 3

// The least time the reader takes over a few reads of the text: its own
// time, which test files running alongside it don't add to, as they do to
// the clock's, and without a pause to collect garbage, which one read can have
function readingTime(text: string) {
  let least = Infinity
  for (let read = 0; read < READS; read++) {
    const start = process.cpuUsage()
    readPastedRecipe(text)
    const { user, system } = process.cpuUsage(start)
    least = Math.min(least, (user + system) / 1000)
  }
  return least
}

// How many ingredients each section has, in order: [['For the soup', 7]]
function sectionsOf({ recipe }: RecipeReading) {
  const counts = new Map<string, number>()
  for (const { section } of recipe.ingredients) {
    counts.set(section ?? '', (counts.get(section ?? '') ?? 0) + 1)
  }
  return [...counts]
}

// What the review shows of a reading, to compare with what a fixture gives
function summaryOf(reading: RecipeReading) {
  const { recipe } = reading
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prepTime: recipe.prepTime,
    cookTime: recipe.cookTime,
    tags: recipe.tags,
    sections: sectionsOf(reading),
    steps: recipe.steps.length,
    stepSections: [...new Set(recipe.steps.map(step => step.section ?? ''))],
    warnings: reading.warnings,
    missingAmounts: reading.missingAmounts,
    usedFormat: reading.usedFormat,
  }
}

describe('readPastedRecipe', () => {
  it.each([
    [
      'A1, our format with chat',
      OUR_FORMAT_WITH_CHAT,
      {
        title: "Grandma's Lasagna",
        servings: 8,
        prepTime: 30,
        cookTime: 75,
        tags: ['ai drafted', 'dinner', 'pasta'],
        sections: [
          ['For the sauce', 4],
          ['For the filling', 3],
        ],
        steps: 6,
        stepSections: ['For the sauce', 'For the filling', 'To assemble'],
        warnings: [],
        missingAmounts: [],
        usedFormat: true,
      },
    ],
    [
      'A1, selected and copied',
      OUR_FORMAT_SELECTION_COPY,
      {
        title: "Grandma's Lasagna",
        servings: 8,
        sections: [
          ['For the sauce', 4],
          ['For the filling', 3],
        ],
        steps: 6,
        stepSections: ['For the sauce', 'For the filling', 'To assemble'],
        warnings: [],
        missingAmounts: [],
        usedFormat: true,
      },
    ],
    [
      'our start line joined to the copy line',
      `Great, I have everything I need! Copy this whole message into Feast Planner. Feast Planner recipe v1 Title: Toast Description: Crisp and buttery. Servings: 1 Prep time: 5 minutes Labels: breakfast\n\n${TOAST}\nEnd of recipe`,
      {
        title: 'Toast',
        description: 'Crisp and buttery.',
        servings: 1,
        prepTime: 5,
        tags: ['ai drafted', 'breakfast'],
        warnings: [],
        usedFormat: true,
      },
    ],
    [
      "an ingredient joined to the steps' title",
      'Feast Planner recipe v1\nTitle: Toast\nServings: 1\nPrep time: 5 minutes\n\nIngredients:\n\n2 slices bread\n1 tbsp butter Steps:\n\nToast the bread until golden.\nSpread with the butter.\n\nEnd of recipe',
      {
        title: 'Toast',
        sections: [['', 2]],
        steps: 2,
        warnings: [],
        missingAmounts: [],
      },
    ],
    [
      'Still missing joined to the last step',
      'Feast Planner recipe v1\nTitle: Toast\nServings: 1\nPrep time: 5 minutes\n\nIngredients:\n\n2 slices bread\n1 tbsp butter\nSteps:\n\nToast the bread until golden.\nSpread with the butter. Still missing:\nbread size\npan size\n\nEnd of recipe',
      {
        title: 'Toast',
        steps: 2,
        warnings: [
          { code: 'still-missing', names: ['bread size', 'pan size'] },
        ],
      },
    ],
    [
      'a short step that says how long, without numbers',
      'Banana Bread\n\nIngredients\n3 ripe bananas\n1/3 cup butter, melted\n1 egg\nInstructions\nHeat the oven to 350°F and grease a loaf pan.\nMash the bananas and mix in the butter and egg.\nPour into the pan.\nBake 60 minutes.\nCool for 10 minutes before slicing.',
      { cookTime: 0, steps: 5 },
    ],
    [
      'labels a renderer joined, of every kind',
      `## Toast\n\nYields: 1 serving Prep Time: 5 minutes Bake Time: 10 minutes\n\n${TOAST}`,
      { servings: 1, prepTime: 5, cookTime: 10, warnings: [] },
    ],
    [
      'a heading in bold after an emoji',
      '## Fajitas\n\nServes 4 | Prep: 15 min\n\n## Ingredients\n\n🐔 **Chicken & marinade**\n- 1 1/2 lb chicken breasts\n- Juice of 1 lime\n\n🫑 **Veggies**\n- 3 bell peppers, sliced\n- 1 large onion, sliced\n\n## Steps\n1. Marinate the chicken for 30 minutes.\n2. Cook the chicken and vegetables until charred.',
      {
        sections: [
          ['Chicken & marinade', 2],
          ['Veggies', 2],
        ],
        missingAmounts: [],
      },
    ],
    [
      'a steps heading in its own words',
      '# Test Soup\n\n## Ingredients\n- 2 cups water\n- 1 onion, chopped\n- 1 tsp salt\n\n## Let’s Cook!\n1. Boil the water.\n2. Add the onion and salt and simmer for 10 minutes.',
      { sections: [['', 3]], steps: 2, missingAmounts: [] },
    ],
    [
      'storage and nutrition after the steps',
      `## Toast\n\n${TOAST}\n\n### Storage Instructions\n- Keep it in a tin for a day.\n\n### Reheating Instructions\n- Warm it in the oven.\n\n**Nutritional Information (per serving):**\n\n* Calories: 180`,
      {
        steps: 2,
        stepSections: [''],
        description:
          'Notes: Keep it in a tin for a day. Warm it in the oven. Calories: 180',
      },
    ],
    [
      'the ingredients again in other units',
      '## Victoria Sponge\n\n**Serves:** 8\n\n### Ingredients (US)\n- 1 cup butter, softened\n- 1 cup sugar\n- 4 eggs\n\n### Ingredients (Metric)\n- 225 g butter, softened\n- 225 g caster sugar\n- 4 eggs\n\n### Method\n1. Heat the oven to 180°C (350°F).\n2. Beat everything together and bake for 25 minutes.',
      {
        title: 'Victoria Sponge',
        servings: 8,
        sections: [['', 3]],
        steps: 2,
        warnings: [
          { code: 'other-units' },
          { code: 'not-given', names: ['times'] },
        ],
      },
    ],
    [
      'labels that say there is nothing',
      `Feast Planner recipe v1\nTitle: Toast\nDescription: N/A\nServings: 1\nPrep time: 5 minutes\nCook time: none\nLabels: None\n\n${TOAST}\nEnd of recipe`,
      { description: '', cookTime: 0, tags: ['ai drafted'], warnings: [] },
    ],
    [
      'A3, ChatGPT Markdown',
      CHATGPT_MARKDOWN,
      {
        title: 'Chicken Tortilla Soup',
        description: 'Notes: Add a squeeze of lime.',
        servings: 6,
        prepTime: 15,
        cookTime: 35,
        sections: [
          ['For the soup', 7],
          ['To serve', 2],
        ],
        steps: 5,
        warnings: [{ code: 'notes-in-description' }],
        missingAmounts: ['Fresh cilantro'],
        usedFormat: false,
      },
    ],
    [
      'A4, a selection copy',
      SELECTION_COPY,
      {
        title: 'Banana Bread',
        sections: [
          ['Filling', 3],
          ['For serving', 1],
        ],
        steps: 4,
        warnings: [
          { code: 'not-given', names: ['servings', 'times'] },
          { code: 'dropped-text' },
        ],
        missingAmounts: [],
      },
    ],
    [
      'A5, Gemini Markdown',
      GEMINI_MARKDOWN,
      {
        title: 'Classic Pancakes',
        servings: 8,
        prepTime: 10,
        cookTime: 15,
        sections: [
          ['Dry ingredients', 4],
          ['Wet ingredients', 3],
        ],
        steps: 3,
        warnings: [],
        missingAmounts: [],
      },
    ],
    [
      'our JSON',
      OUR_JSON,
      {
        title: 'Weeknight Chili',
        servings: 6,
        tags: ['ai drafted', 'dinner'],
        sections: [
          ['', 2],
          ['To serve', 2],
        ],
        steps: 3,
        warnings: [],
      },
    ],
    [
      'schema.org in a JSON fence',
      SCHEMA_ORG_FENCE,
      {
        title: 'Fudgy Brownies',
        servings: 16,
        tags: ['ai drafted', 'dessert'],
        sections: [['', 5]],
        steps: 3,
        warnings: [],
      },
    ],
    [
      'flattened text',
      FLATTENED,
      {
        title: 'Quick Guacamole',
        sections: [['', 4]],
        steps: 3,
        warnings: [{ code: 'flat' }],
        usedFormat: true,
      },
    ],
    [
      'a whole chat',
      WHOLE_CHAT,
      {
        title: 'Banana Muffins',
        sections: [['', 6]],
        steps: 4,
        warnings: [],
        usedFormat: true,
      },
    ],
    [
      'a chat with its prompt cut short',
      TRUNCATED_PROMPT_CHAT,
      {
        title: 'Garlic Butter Rice',
        sections: [['', 5]],
        steps: 3,
        warnings: [],
      },
    ],
    [
      'a chat with its prompt’s last line joined to the one above',
      JOINED_PROMPT_CHAT,
      {
        title: "Nana's Chocolate Chip Cookies",
        servings: 24,
        sections: [['', 4]],
        steps: 3,
        warnings: [
          { code: 'guessed-title', title: "Nana's Chocolate Chip Cookies" },
          { code: 'not-given', names: ['times'] },
        ],
      },
    ],
    [
      'two versions',
      TWO_VERSIONS,
      {
        title: 'Lemon Bars',
        servings: 16,
        sections: [['', 6]],
        warnings: [{ code: 'several-versions', count: 2 }],
      },
    ],
    [
      'no titles',
      NO_TITLES,
      {
        title: 'Lemon Garlic Shrimp',
        description: '',
        servings: 2,
        sections: [['', 5]],
        steps: 4,
        warnings: [{ code: 'not-given', names: ['times'] }],
      },
    ],
    [
      'a chat line as the ingredients title',
      CHAT_LINE_TITLE,
      {
        title: '',
        servings: 4,
        sections: [['', 5]],
        steps: 4,
        warnings: [
          { code: 'no-title' },
          { code: 'not-given', names: ['times'] },
        ],
      },
    ],
    [
      'a title guessed above the ingredients',
      `Toasted Cheese Sandwich\nServes 1\nPrep time: 5 minutes\n\n${TOAST}`,
      {
        title: 'Toasted Cheese Sandwich',
        warnings: [{ code: 'guessed-title', title: 'Toasted Cheese Sandwich' }],
      },
    ],
    [
      'the same recipe twice, without our format',
      `## Toast\nServes 1\nPrep time: 5 minutes\n${TOAST}\n\nOk, more butter:\n\n## Toast\nServes 2\nPrep time: 5 minutes\n${TOAST}`,
      {
        title: 'Toast',
        servings: 2,
        warnings: [{ code: 'several-versions', count: 2 }],
      },
    ],
    [
      'what is still missing',
      `Feast Planner recipe v1\nTitle: Toast\nServings: 1\nPrep time: 5 minutes\n${TOAST}\nStill missing:\n- bread size\nEnd of recipe`,
      {
        title: 'Toast',
        warnings: [{ code: 'still-missing', names: ['bread size'] }],
        usedFormat: true,
      },
    ],
  ])('reads %s', (_name, text, expected) => {
    const reading = recipeReading(readPastedRecipe(text))

    expect(summaryOf(reading)).toMatchObject(expected)
    expect(reading.recipe).toMatchObject({
      sourceUrl: '',
      sourceName: '',
      imageUrl: '',
      public: false,
    })
    expect(reading.recipe.tags[0]).toBe('ai drafted')
  })

  it('reads amounts given in parts, and a name that ends in a mark', () => {
    const { recipe } = recipeReading(readPastedRecipe(OUR_JSON))
    const brownies = recipeReading(readPastedRecipe(SCHEMA_ORG_FENCE))

    expect(recipe.ingredients[1]).toEqual({
      quantity: '2 cups',
      name: 'chicken broth, warm',
    })
    expect(brownies.recipe.steps[0].text).toContain('8" pan')
  })

  it('reads A5 amounts written after the name', () => {
    const { recipe } = recipeReading(readPastedRecipe(GEMINI_MARKDOWN))

    expect(recipe.ingredients).toEqual(
      expect.arrayContaining([
        { quantity: '1/4 tsp', name: 'Salt', section: 'Dry ingredients' },
        {
          quantity: '3 tbsp',
          name: 'Butter, melted',
          section: 'Wet ingredients',
        },
      ]),
    )
  })

  it('reads A2 as the recipe in the format, in sections', () => {
    const reading = recipeReading(readPastedRecipe(SOFT_BREAK_COPY))

    expect(summaryOf(reading)).toMatchObject({
      title: 'Tomato Soup',
      servings: 4,
      sections: [
        ['For the soup', 4],
        ['For serving', 1],
      ],
      steps: 5,
      warnings: [],
      usedFormat: true,
    })
  })

  it('leaves the chat between two recipes out of both', () => {
    const reading = readPastedRecipe(
      `## Toast\n\n${TOAST}\n\nAnd here's the sweet version you asked about:\n\n## Cinnamon Toast\n\n${TOAST}`,
    )
    if (reading.kind !== 'choose') throw new Error(reading.kind)

    expect(
      reading.choices.map(
        choice => recipeReading(choice.reading).recipe.steps.length,
      ),
    ).toEqual([2, 2, 4])
  })

  it("warns of only the first recipe's guessed title when both are one", () => {
    const reading = readPastedRecipe(
      `## Toast\n\n${TOAST}\n\nCinnamon Toast\n\n${TOAST}`,
    )
    if (reading.kind !== 'choose') throw new Error(reading.kind)

    expect(recipeReading(reading.choices[1].reading).warnings).toContainEqual({
      code: 'guessed-title',
      title: 'Cinnamon Toast',
    })
    expect(
      recipeReading(reading.choices[2].reading).warnings.map(
        warning => warning.code,
      ),
    ).not.toContain('guessed-title')
  })

  it('offers the latest of a recipe given again under its title, once', () => {
    const reading = readPastedRecipe(
      `## Toast\n\n${TOAST}\n\n## Jam\n\n${TOAST}\n\n## Toast\n\n${TOAST.replace('bread', 'rye bread')}`,
    )
    if (reading.kind !== 'choose') throw new Error(reading.kind)
    const toast = recipeReading(reading.choices[0].reading)

    expect(reading.choices.map(choice => choice.label)).toEqual([
      'Toast',
      'Jam',
      'Both, as one recipe',
    ])
    expect(toast.recipe.ingredients[0].name).toContain('rye bread')
    expect(toast.warnings).toContainEqual({
      code: 'several-versions',
      count: 2,
    })
  })

  it('offers each of two recipes, and both as one', () => {
    const reading = readPastedRecipe(ROLLS_AND_FROSTING)
    if (reading.kind !== 'choose') throw new Error(reading.kind)
    const both = recipeReading(reading.choices[2].reading)

    expect(reading.choices.map(choice => choice.label)).toEqual([
      'Cinnamon Rolls',
      'Cream Cheese Frosting',
      'Both, as one recipe',
    ])
    expect(sectionsOf(both)).toEqual([
      ['', 6],
      ['Cream Cheese Frosting', 3],
    ])
  })

  it.each([
    ['too-long', 'x'.repeat(100_001), false],
    ['chat-link', 'https://chatgpt.com/share/abc', false],
    ['still-asking', PROMPT_THEN_QUESTION, false],
    ['still-asking', RECAP_THEN_QUESTIONS, false],
    [
      'still-asking',
      RECAP_THEN_QUESTIONS.replaceAll(/^(?:- |\d\. )/gm, ''),
      false,
    ],
    ['pasted-prompt', RECIPE_PROMPT, false],
    ['line-too-long', LONG_METHOD_LINE, false],
    ['line-too-long', LONG_JSON_STEP, false],
    [
      'line-too-long',
      `Feast Planner recipe v1\nTitle: Toast\nDescription: ${'a'.repeat(4001)}\n${TOAST}\nEnd of recipe`,
      true,
    ],
    ['no-recipe', CHAT_ONLY, false],
    ['no-ingredients', STEPS_ONLY, false],
    ['no-steps', INGREDIENTS_ONLY, false],
    ['too-many-ingredients', MANY_INGREDIENTS, false],
    ['too-many-steps', MANY_STEPS, false],
    [
      'no-steps',
      'Feast Planner recipe v1\nTitle: Toast\nIngredients:\n- 2 slices bread',
      true,
    ],
  ])('gives %s', (problem, text, usedFormat) => {
    expect(readPastedRecipe(text)).toEqual({
      kind: 'problem',
      problem,
      usedFormat,
    })
  })

  // Each worst case at the most that's read, and at a quarter of that. A
  // reader whose time is in step with the size takes 4 times as long on the
  // whole. A pattern that backtracks, or a loop over the lines for each
  // line, takes 16 times as long or more. That tells them apart on any
  // machine, with coverage or not, as a time on the clock can't
  it.each([
    ['bold that never ends', boldRun, 25_000],
    ['one long paragraph', longParagraph, 90_000],
    ['long lines full of marks', longLines, 3900],
    ['a link closed by many brackets', linkBrackets, 99_000],
    ['the prompt’s first line over and over', promptFirstRun, 3000],
    ['short lines', shortLines, 49_980],
    ['a list’s title over and over', listTitles, 14_000],
    ['steps just short of long', unnumberedLines, 3999],
    ['JSON with one long paragraph', jsonParagraph, 90_000],
  ])('reads %s in time in step with its size', (_name, sample, size) => {
    const text = sample(size)
    // Read, not turned away as too long
    expect(text.length).toBeLessThanOrEqual(PAGE_LIMITS.text)

    // One read of the whole first, not timed, which readies the reader's
    // code for both. Without it, the whole's reads can still be readying it,
    // as the prompt's first line's were, at twice the time
    readPastedRecipe(text)
    const quarter = readingTime(sample(Math.floor(size / 4)))
    const whole = readingTime(text)
    const growth = whole / Math.max(quarter, LEAST_TIME_MS)

    expect(growth).toBeLessThan(MAX_GROWTH)
  })
})

describe('servingsOf', () => {
  it.each([
    ['Serves 4', 4],
    ['8 pancakes', 8],
    ['Makes about 1 cup', 0],
    ['Makes 1 1/2 cups', 0],
    ['Makes about 2 dozen cookies', 24],
    ['4 to 6', 4],
    ['', 0],
    [undefined, 0],
    [6.7, 6],
    [-2, 0],
    ['5000', 1000],
  ])('reads %p as %p', (value, servings) => {
    expect(servingsOf(value)).toBe(servings)
  })
})

describe('tagsOf', () => {
  it('puts ai drafted first, then the labels given, once each', () => {
    expect(tagsOf(['Dinner, pasta; AI Drafted', 'dinner'])).toEqual([
      'ai drafted',
      'dinner',
      'pasta',
    ])
  })

  it('leaves out a label that says there are none', () => {
    expect(tagsOf(['dinner, None', 'N/A'])).toEqual(['ai drafted', 'dinner'])
  })
})

/** @jest-environment node */
import { readRecipeFromText } from './text-recipe'
import { RECIPE_LIMITS } from '@/constants'

// A made-up recipe, shaped like a newsletter's recipe page as a browser
// shows it: a byline, the dish's name and an introduction, ingredients
// under headings in capitals, one a paragraph, then the steps as plain
// paragraphs, one broken over three lines, and the book and newsletter after
const NEWSLETTER_PAGE = `September 12, 2025
Answered by Maya Lindqvist.
Brown Butter Apple Blondies

These blondies taste like the first cold morning of the year. Brown butter! Apples! A little cardamom! I bake them for every potluck, and the pan always comes back empty. Grated apple stands in for the egg, which keeps them fudgy rather than cakey.

FOR THE BLONDIES

1/3 cup grated apple (from about 1 small apple)

½ cup (1 stick) unsalted butter, browned and cooled

¾ cup packed dark brown sugar

¼ cup granulated sugar

1 tablespoon molasses

1¼ cups bread flour

½ teaspoon fine sea salt

1/8 teaspoon ground cardamom

FOR THE CINNAMON GLAZE

⅔ cup powdered sugar

2 tablespoons whole milk

½ teaspoon ground cinnamon

Pinch of salt

Start with the blondies. Squeeze the grated apple in a clean kitchen towel to remove as much juice as you can. You should have about ¼ cup of apple left.

Heat the oven to 325°F and line an 8-inch square pan with parchment.

In a large bowl, whisk the browned butter, both sugars, and molasses until smooth. Fold in the apple, flour, salt, and cardamom until no streaks of flour remain.

Bake until the top is shiny and the edges are set and pulling away from the
sides, but the middle still looks a little soft, 22 to 25 minutes. Set the pan on a rack and let
the blondies cool completely before you lift them out.

While the blondies cool, make the glaze. Whisk the powdered sugar, milk, cinnamon, and salt until smooth, then drizzle it over the top.

Maya Lindqvist
Fireside Baking by Maya Lindqvist
Buy It

“Fireside Baking” Copyright © 2025 by Maya Lindqvist. Photographs copyright © 2025 by Theo Marsh.Published by Hearth & Hollow Press, an imprint of Northfield Books.

Morning Brief
Weekdays
A morning email with the news you need, in five minutes or less.
EmailSign up
News
Work
Care
Money

Read past issues`

// The same shape, without the page around it
const recipe = (ingredients: string[], steps: string[]) =>
  [
    'A cozy dinner for a weeknight.',
    ...ingredients,
    ...steps,
    'Jane Cook',
  ].join('\n\n')

const SOUP = ['2 lbs tomatoes', '1 onion, chopped', '4 cups vegetable stock']
const SIMMER = 'Simmer everything for 30 minutes, then blend until smooth.'

const textsOf = (read: ReturnType<typeof readRecipeFromText>) => ({
  ingredients: read?.ingredients.map(({ text }) => text),
  steps: read?.steps.map(({ text }) => text),
})

describe('server/recipe-import/text-recipe', () => {
  it('reads a recipe in a newsletter: its ingredients under their headings, and its steps', () => {
    expect(readRecipeFromText(NEWSLETTER_PAGE)).toEqual({
      ingredients: [
        {
          text: '1/3 cup grated apple (from about 1 small apple)',
          section: 'For the blondies',
        },
        {
          text: '½ cup (1 stick) unsalted butter, browned and cooled',
          section: 'For the blondies',
        },
        { text: '¾ cup packed dark brown sugar', section: 'For the blondies' },
        { text: '¼ cup granulated sugar', section: 'For the blondies' },
        { text: '1 tablespoon molasses', section: 'For the blondies' },
        { text: '1¼ cups bread flour', section: 'For the blondies' },
        { text: '½ teaspoon fine sea salt', section: 'For the blondies' },
        {
          text: '1/8 teaspoon ground cardamom',
          section: 'For the blondies',
        },
        { text: '⅔ cup powdered sugar', section: 'For the cinnamon glaze' },
        { text: '2 tablespoons whole milk', section: 'For the cinnamon glaze' },
        {
          text: '½ teaspoon ground cinnamon',
          section: 'For the cinnamon glaze',
        },
        { text: 'Pinch of salt', section: 'For the cinnamon glaze' },
      ],
      steps: [
        {
          text: 'Start with the blondies. Squeeze the grated apple in a clean kitchen towel to remove as much juice as you can. You should have about ¼ cup of apple left.',
        },
        {
          text: 'Heat the oven to 325°F and line an 8-inch square pan with parchment.',
        },
        {
          text: 'In a large bowl, whisk the browned butter, both sugars, and molasses until smooth. Fold in the apple, flour, salt, and cardamom until no streaks of flour remain.',
        },
        {
          text: 'Bake until the top is shiny and the edges are set and pulling away from the sides, but the middle still looks a little soft, 22 to 25 minutes. Set the pan on a rack and let the blondies cool completely before you lift them out.',
        },
        {
          text: 'While the blondies cool, make the glaze. Whisk the powdered sugar, milk, cinnamon, and salt until smooth, then drizzle it over the top.',
        },
      ],
    })
  })

  it('reads the same recipe with its lines one after another, as a server reads a page', () => {
    const read = readRecipeFromText(NEWSLETTER_PAGE.replaceAll(/\n+/g, '\n'))

    expect(read).toEqual(readRecipeFromText(NEWSLETTER_PAGE))
  })

  describe('the dish’s name', () => {
    const HEADLINE = 'Nothing Says Fall Like These Brown Butter Apple Blondies'

    it('is the line above the ingredients that the headline is about', () => {
      expect(readRecipeFromText(NEWSLETTER_PAGE, HEADLINE)).toMatchObject({
        title: 'Brown Butter Apple Blondies',
      })
    })

    it('matches the headline whatever its apostrophes and capitals', () => {
      const text = ['Grandma’s Tomato Soup', recipe(SOUP, [SIMMER])].join('\n')

      expect(
        readRecipeFromText(text, "The Best Bowl: GRANDMA'S TOMATO SOUP"),
      ).toMatchObject({ title: 'Grandma’s Tomato Soup' })
    })

    it('isn’t given without a headline, or when the headline is the name', () => {
      expect(readRecipeFromText(NEWSLETTER_PAGE)).not.toHaveProperty('title')
      expect(
        readRecipeFromText(NEWSLETTER_PAGE, 'Brown Butter Apple Blondies'),
      ).not.toHaveProperty('title')
    })

    it('isn’t a line the headline doesn’t have, or has only inside words', () => {
      const text = ['Apple Blondies', recipe(SOUP, [SIMMER])].join('\n')

      expect(
        readRecipeFromText(NEWSLETTER_PAGE, 'Our Favorite Fall Bakes'),
      ).not.toHaveProperty('title')
      expect(
        readRecipeFromText(text, 'Pineapple Blondies for a Crowd'),
      ).not.toHaveProperty('title')
    })

    it('isn’t a sentence, a single word or a line after the ingredients', () => {
      const text = [
        'Soup tonight.',
        'Soup',
        recipe(SOUP, [SIMMER]),
        'Jane Cook',
      ].join('\n')

      expect(
        readRecipeFromText(text, 'Soup tonight. Soup by Jane Cook'),
      ).not.toHaveProperty('title')
    })
  })

  describe('ingredients', () => {
    it('turns headings among them into sections', () => {
      const read = readRecipeFromText(
        recipe(
          [
            'For the topping:',
            '1 cup oats',
            '2 tbsp honey',
            'Sauce:',
            '1 cup cream',
            '1 tsp mustard',
          ],
          [SIMMER],
        ),
      )

      expect(read?.ingredients).toEqual([
        { text: '1 cup oats', section: 'For the topping' },
        { text: '2 tbsp honey', section: 'For the topping' },
        { text: '1 cup cream', section: 'Sauce' },
        { text: '1 tsp mustard', section: 'Sauce' },
      ])
    })

    it('keeps short lines without an amount between and after them', () => {
      const read = readRecipeFromText(
        recipe(
          [
            '2 lbs tomatoes',
            'Olive oil',
            '1 onion, chopped',
            '4 cups vegetable stock',
            '1 tsp sugar',
            'Salt and pepper, to taste',
            'Fresh basil, for serving',
          ],
          [SIMMER],
        ),
      )

      expect(textsOf(read).ingredients).toEqual([
        '2 lbs tomatoes',
        'Olive oil',
        '1 onion, chopped',
        '4 cups vegetable stock',
        '1 tsp sugar',
        'Salt and pepper, to taste',
        'Fresh basil, for serving',
      ])
    })

    it('leaves out short lines before them, like the dish’s name', () => {
      const read = readRecipeFromText(
        ['March 3, 2025', 'Tomato Soup', ...SOUP, SIMMER].join('\n'),
      )

      expect(textsOf(read).ingredients).toEqual(SOUP)
    })

    it.each([
      ['servings', ['Tomato soup', '4 servings', 'Ingredients']],
      [
        'a rating',
        ['5 from 12 votes', 'Print Recipe', 'Pin Recipe', 'Ingredients'],
      ],
      [
        'a date',
        ['4 October 2024', 'By Jane Cook', 'Tomato soup', 'FOR THE SOUP'],
      ],
      [
        'a recipe card’s times',
        [
          'Prep Time',
          '10 minutes',
          'Cook Time',
          '30 minutes',
          'Servings',
          '4 people',
          'Calories',
          '250kcal',
          'Author',
          'Jane Cook',
          'Ingredients',
        ],
      ],
    ])('leaves out %s above them, with an amount', (_, above) => {
      const read = readRecipeFromText([...above, ...SOUP, SIMMER].join('\n'))

      expect(textsOf(read).ingredients).toEqual(SOUP)
    })

    it('keeps the first ones when a heading follows them', () => {
      const read = readRecipeFromText(
        recipe(
          [
            '1 lb spaghetti',
            'For the sauce',
            '2 lbs tomatoes',
            '1 onion, chopped',
            '2 tbsp olive oil',
          ],
          ['Boil the spaghetti, and simmer the tomatoes with the onion.'],
        ),
      )

      expect(read?.ingredients).toEqual([
        { text: '1 lb spaghetti' },
        { text: '2 lbs tomatoes', section: 'For the sauce' },
        { text: '1 onion, chopped', section: 'For the sauce' },
        { text: '2 tbsp olive oil', section: 'For the sauce' },
      ])
    })

    it('leaves out the list’s title, bullets and list numbers', () => {
      const read = readRecipeFromText(
        recipe(
          [
            'Ingredients',
            '• 2 lbs tomatoes',
            '- 1 onion, chopped',
            '3. 4 cups vegetable stock',
            '▢ Pinch of salt',
          ],
          [SIMMER],
        ),
      )

      expect(textsOf(read).ingredients).toEqual([...SOUP, 'Pinch of salt'])
    })

    it('reads the longest list on the page', () => {
      const read = readRecipeFromText(
        [
          'What you need for the dip',
          '1 cup yogurt',
          '2 tbsp tahini',
          '1 lemon, juiced',
          'Stir everything together and chill for an hour.',
          'For the salad',
          ...SOUP,
          '1 cup cream',
          SIMMER,
        ].join('\n\n'),
      )

      expect(textsOf(read).ingredients).toEqual([...SOUP, '1 cup cream'])
    })

    it('needs most of the list to have amounts', () => {
      expect(
        readRecipeFromText(
          recipe(
            [
              ...SOUP,
              'Olive oil',
              'Garlic',
              'Basil',
              'Oregano',
              'Croutons, for serving',
            ],
            [SIMMER],
          ),
        ),
      ).toBeUndefined()
    })

    it('needs at least 3 lines with an amount', () => {
      expect(
        readRecipeFromText(recipe(SOUP.slice(0, 2), [SIMMER])),
      ).toBeUndefined()
    })

    it('leaves out ones past what a recipe can have', () => {
      const lines = Array.from(
        { length: RECIPE_LIMITS.ingredients + 50 },
        (_, index) => `${index + 1} cups water`,
      )

      const read = readRecipeFromText(recipe(lines, [SIMMER]))

      expect(read?.ingredients).toHaveLength(RECIPE_LIMITS.ingredients)
    })
  })

  describe('steps', () => {
    it('reads each paragraph, or each line that reads as one, as a step', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          'Heat the oil in a large pot over medium heat.\nAdd the onion and cook until soft, about 5 minutes.',
          'Add the tomatoes and stock (and a pinch of sugar)',
        ]),
      )

      expect(textsOf(read).steps).toEqual([
        'Heat the oil in a large pot over medium heat.',
        'Add the onion and cook until soft, about 5 minutes.',
        'Add the tomatoes and stock (and a pinch of sugar)',
      ])
    })

    it('reads one that starts with an amount as a step, not an ingredient', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          '30 minutes before serving, take the soup off the heat.',
          SIMMER,
        ]),
      )

      expect(textsOf(read)).toEqual({
        ingredients: SOUP,
        steps: [
          '30 minutes before serving, take the soup off the heat.',
          SIMMER,
        ],
      })
    })

    it('joins lines broken in the middle of a sentence', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          'Simmer everything, stirring now and\nthen, for 30 minutes,\nuntil the tomatoes break down.',
        ]),
      )

      expect(textsOf(read).steps).toEqual([
        'Simmer everything, stirring now and then, for 30 minutes, until the tomatoes break down.',
      ])
    })

    describe('broken off before a number or a capital, as pasted text can be', () => {
      // The newsletter's wrapped step, wrapped before its time instead
      const rewrapped = NEWSLETTER_PAGE.replace(
        'pulling away from the\nsides, but the middle still looks a little soft, 22',
        'pulling away from the sides, but the middle still looks a little soft,\n22',
      )

      it.each([
        ['with paragraphs', rewrapped],
        ['one line after another', rewrapped.replaceAll(/\n+/g, '\n')],
      ])('joins the newsletter’s step back together, %s', (_, page) => {
        expect(readRecipeFromText(page)).toEqual(
          readRecipeFromText(NEWSLETTER_PAGE),
        )
      })

      it.each([
        'Preheat the oven to\n350°F and line a tray with parchment paper.',
        'Heat the oil in a large Dutch oven over medium heat, then add the onion and cook for\n5 minutes, until soft.',
        'Heat the oil in a large Dutch oven over medium heat, then add the onion and\nParmesan rind, and cook until soft.',
      ])('joins %p', step => {
        const read = readRecipeFromText(recipe(SOUP, [step, SIMMER]))

        expect(textsOf(read).steps).toEqual([step.replace('\n', ' '), SIMMER])
      })

      it.each([
        [
          'the next paragraph',
          [
            SIMMER,
            'Adapted from',
            'The Soup Book, by Jane Cook (Hearth Press).',
          ],
          '\n\n',
        ],
        [
          'an ingredient line',
          [SIMMER, 'Blueberry sauce', '2 cups blueberries (fresh or frozen)'],
          '\n',
        ],
        [
          'a line that could end a sentence',
          [
            SIMMER,
            'About the author',
            'Jane Cook writes about food from Maine.',
          ],
          '\n',
        ],
      ])('doesn’t join a line to %s', (_, steps, separator) => {
        const read = readRecipeFromText(
          [...SOUP, ...steps, 'Jane Cook'].join(separator),
        )

        expect(read?.steps).toEqual([{ text: SIMMER }])
      })
    })

    it.each([
      ['1. ', '2. '],
      ['Step 1: ', 'Step 2: '],
      ['1) ', '2) '],
      ['- ', '• '],
    ])('leaves out their numbers or bullets, as in %p', (first, second) => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          `${first}Heat the oil in a large pot over medium heat.`,
          `${second}${SIMMER}`,
        ]),
      )

      expect(textsOf(read).steps).toEqual([
        'Heat the oil in a large pot over medium heat.',
        SIMMER,
      ])
    })

    it('skips numbers on lines of their own', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          '1',
          'Heat the oil in a large pot over medium heat.',
          'Step 2',
          SIMMER,
        ]),
      )

      expect(textsOf(read).steps).toEqual([
        'Heat the oil in a large pot over medium heat.',
        SIMMER,
      ])
    })

    it.each(['Instructions', 'Method', 'Directions:', 'STEPS'])(
      'skips their title, %p',
      title => {
        const read = readRecipeFromText(recipe(SOUP, [title, SIMMER]))

        expect(read?.steps).toEqual([{ text: SIMMER }])
      },
    )

    it('turns headings among them into sections', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          'FOR THE SOUP',
          SIMMER,
          'For the croutons:',
          'Toss the bread with oil and bake until golden, about 10 minutes.',
        ]),
      )

      expect(read?.steps).toEqual([
        { text: SIMMER, section: 'For the soup' },
        {
          text: 'Toss the bread with oil and bake until golden, about 10 minutes.',
          section: 'For the croutons',
        },
      ])
    })

    describe('with more than one way to cook them', () => {
      const PRESSURE_COOK =
        'Pressure cook everything on high for 10 minutes, then blend.'

      it.each([
        [
          'Stovetop Method',
          'Instant Pot Instructions',
          'Instant Pot Instructions',
        ],
        ['STOVETOP', 'INSTANT POT', 'Instant pot'],
        ['Stovetop Version', 'Slow Cooker Version', 'Slow Cooker Version'],
      ])(
        'start a section at each one’s heading without a colon, %p and %p',
        (first, second, section) => {
          const read = readRecipeFromText(
            recipe(SOUP, [first, SIMMER, second, PRESSURE_COOK]),
          )

          expect(read?.ingredients.map(({ text }) => text)).toEqual(SOUP)
          expect(read?.steps).toEqual([
            { text: SIMMER, section: expect.stringMatching(/^Stovetop/) },
            { text: PRESSURE_COOK, section },
          ])
        },
      )

      it('start a section at one’s heading right after the ingredients, not take it for one', () => {
        const read = readRecipeFromText(
          [...SOUP, 'Stovetop Method', SIMMER].join('\n'),
        )

        expect(read?.ingredients.map(({ text }) => text)).toEqual(SOUP)
        expect(read?.steps).toEqual([
          { text: SIMMER, section: 'Stovetop Method' },
        ])
      })

      it('leave the last ingredient that names a dish made a way, not only a way', () => {
        const read = readRecipeFromText(
          [...SOUP, 'Grilled bread', SIMMER].join('\n'),
        )

        expect(read?.ingredients.at(-1)).toEqual({ text: 'Grilled bread' })
        expect(read?.steps).toEqual([{ text: SIMMER }])
      })

      it('start a section at the heading of one that names the dish too, before them', () => {
        const read = readRecipeFromText(
          recipe(SOUP, ['Instructions', 'Slow Cooker Tomato Soup', SIMMER]),
        )

        expect(read?.steps).toEqual([
          { text: SIMMER, section: 'Slow Cooker Tomato Soup' },
        ])
      })

      it('don’t take a first step that mentions one for a heading', () => {
        const LINE =
          'Line a baking sheet with parchment paper (or a silicone mat)'

        expect(readRecipeFromText(recipe(SOUP, [LINE, SIMMER]))?.steps).toEqual(
          [{ text: LINE }, { text: SIMMER }],
        )
      })

      it.each(['More Instant Pot Recipes', 'How to Store Instant Pot Soup'])(
        'stop at a heading that names a dish too once they’ve started, %p',
        heading => {
          const read = readRecipeFromText(
            recipe(SOUP, [
              SIMMER,
              heading,
              'Keep the soup in the fridge for up to three days, or freeze it.',
            ]),
          )

          expect(read?.steps).toEqual([{ text: SIMMER }])
        },
      )

      it('don’t take a step that starts with one’s label for a heading', () => {
        const read = readRecipeFromText(
          recipe(SOUP, [
            SIMMER,
            'Instant Pot: pressure cook on high',
            'Serve the soup hot, with crusty bread.',
          ]),
        )

        expect(read?.steps).toEqual([{ text: SIMMER }])
      })
    })

    it.each([
      ['a name', 'Jane Cook'],
      ['a link to buy the book', 'Buy It'],
      [
        'a copyright line',
        'Copyright © 2025 Jane Cook. All rights reserved by the publisher.',
      ],
      ['notes', 'Notes'],
      ['notes in capitals', 'NOTES'],
      ['notes with a colon', 'Notes:'],
      ['make ahead', 'Make ahead:'],
      ['variations', 'Variations:'],
      ['substitutions', 'Substitutions:'],
      ['serving suggestions', 'Serving suggestions:'],
      ['equipment', 'Equipment:'],
      ['FAQ', 'FAQ:'],
      ['frequently asked questions', 'Frequently asked questions:'],
      ['nutrition facts', 'Nutrition'],
      ['related recipes', 'You might also like'],
      ['a heading in capitals', 'DAILY BRIEF'],
      ['a list of amounts', '250 calories, 12 g fat, 30 g carbs, 8 g protein.'],
    ])('stop at %s', (_, line) => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          SIMMER,
          line,
          'The soup keeps in the fridge for up to 3 days, or frozen for a month.',
        ]),
      )

      expect(read?.steps).toEqual([{ text: SIMMER }])
    })

    it.each([
      'Did you make this recipe? Tag @foodblog on Instagram and let us know how it was!',
      'Thanks for reading! Subscribe for free to receive new posts and support my work.',
      "That's it for this week. See you next Sunday, and happy cooking!",
      'Have you tried this recipe? Rate it and leave a comment below!',
    ])('stop at a sign-off to the reader, %p', signOff => {
      const read = readRecipeFromText(recipe(SOUP, [SIMMER, signOff]))

      expect(read?.steps).toEqual([{ text: SIMMER }])
    })

    it.each([
      'Jane says:\nThe soup was lovely, and my kids asked for seconds.',
      'Sam wrote:\nI made this last night and it was amazing, thank you!',
    ])('stop at a comment, %p', comment => {
      const read = readRecipeFromText(recipe(SOUP, [SIMMER, comment]))

      expect(read?.steps).toEqual([{ text: SIMMER }])
    })

    it('stop at another list of ingredients, as a sub-recipe’s', () => {
      const read = readRecipeFromText(
        [
          'Pancakes',
          '1 cup flour',
          '1 cup milk',
          '1 egg',
          '2 tbsp sugar',
          '1 tsp baking powder',
          'Whisk everything together until smooth.',
          'Cook ladlefuls in a hot pan until golden on both sides.',
          'For the blueberry sauce:',
          'Ingredients',
          '2 cups blueberries (fresh or frozen)',
          '1/4 cup maple syrup (or honey)',
          'Instructions',
          'Simmer the berries with the syrup until they burst, about 10 minutes.',
        ].join('\n'),
      )

      expect(read?.steps).toEqual([
        { text: 'Whisk everything together until smooth.' },
        { text: 'Cook ladlefuls in a hot pan until golden on both sides.' },
      ])
    })

    it('don’t take an ingredient line for one', () => {
      const read = readRecipeFromText(
        recipe(SOUP, [
          SIMMER,
          'For the croutons:',
          '2 cups bread cubes (from a day-old loaf)',
          'Toss the bread with oil and bake until golden, about 10 minutes.',
        ]),
      )

      expect(read?.steps).toEqual([{ text: SIMMER }])
    })

    it('stop past what a recipe can have', () => {
      const steps = Array.from(
        { length: RECIPE_LIMITS.steps + 50 },
        (_, index) => `Stir the pot again and taste it, round ${index + 1}.`,
      )

      const read = readRecipeFromText(recipe(SOUP, steps))

      expect(read?.steps).toHaveLength(RECIPE_LIMITS.steps)
    })

    it('needs at least one', () => {
      expect(readRecipeFromText(recipe(SOUP, ['Enjoy!']))).toBeUndefined()
    })
  })

  describe('pages without a recipe', () => {
    it('finds none in an article with amounts in it', () => {
      const article = [
        '3 things to know about your grocery bill',
        'By Sam Reyes',
        'Spend $5 a day on lunch and it adds up to $1,825 a year. Here is what shoppers are doing about it.',
        '2 in 5 shoppers now buy store brands',
        '1 in 3 plan meals for the week',
        '70% of shoppers compare prices online',
        'Prices have risen faster than wages for three years, and families are noticing at the checkout.',
        'Economists expect that to ease next year, though not by much.',
      ].join('\n\n')

      expect(readRecipeFromText(article)).toBeUndefined()
    })

    it('finds none in a nutrition table', () => {
      const table = [
        'Nutrition facts',
        'Serving size 1 cup (228g)',
        'Calories 250',
        'Total Fat 12g 18%',
        'Sodium 470mg 20%',
        '250 calories',
        '12 g total fat',
        '30 g carbohydrates',
        '8 g protein',
        'Percent Daily Values are based on a 2,000 calorie diet.',
      ].join('\n')

      expect(readRecipeFromText(table)).toBeUndefined()
    })

    it('finds none in a shopping list', () => {
      const list = [
        'My list for the week',
        '2 lbs chicken thighs',
        '1 dozen eggs',
        '3 cups rice',
        '1 bunch cilantro',
        'Happy shopping!',
        'Share this list',
      ].join('\n')

      expect(readRecipeFromText(list)).toBeUndefined()
    })

    it('finds none in a shopping haul, its sentences about the list', () => {
      const haul = [
        'How I cut my grocery bill in half',
        'Here is what I bought this week, and what it cost.',
        '2 lbs chicken thighs',
        '1 bag of rice',
        '3 cans of black beans',
        '1 gallon of milk',
        'The whole haul came to $38, which is about half of what we used to spend.',
        "I plan the week's meals on Sunday so nothing goes to waste.",
        'Newsletter',
      ].join('\n')

      expect(readRecipeFromText(haul)).toBeUndefined()
    })

    it.each(['\n', '\n\n'])(
      'finds none in a product’s specifications, lines apart by %p',
      separator => {
        const specs = [
          '6.1 inch display',
          '128 GB storage',
          '12 MP camera',
          '2 year warranty',
          'Order today and get free shipping on all orders over $50.',
        ].join(separator)

        expect(readRecipeFromText(specs)).toBeUndefined()
      },
    )

    it('finds none in no text', () => {
      expect(readRecipeFromText('')).toBeUndefined()
      expect(readRecipeFromText('\n \n')).toBeUndefined()
    })
  })
})

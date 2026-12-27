import { PROMPT_FIRST } from './constants'
import { RECIPE_PROMPT } from './recipe-prompt'

// Made-up pastes, used only by tests: the fixtures of the spec's Appendix A,
// verbatim, and the one-line cases of its tests.

/** Appendix A1: our format with chat around it. */
export const OUR_FORMAT_WITH_CHAT = `Great, I have everything I need! Here's your recipe:

Copy this whole message into Feast Planner.

Feast Planner recipe v1
Title: Grandma's Lasagna
Description: Rich beef lasagna for Sunday dinner.
Servings: 8
Prep time: 30 minutes
Cook time: 75 minutes
Labels: dinner, Pasta

Ingredients:

For the sauce:
- 1 lb ground beef
- 1 (28 oz) can crushed tomatoes
- 2 cloves garlic, minced
- salt, to taste

For the filling:
- 15 oz ricotta
- 1 egg
- a pinch of nutmeg

Steps:

For the sauce:
1. Brown the beef in a large skillet over medium heat, about 8 minutes.
2. Add the garlic and tomatoes and simmer for 20 minutes. Season with salt.

For the filling:
3. Mix the ricotta, egg and nutmeg.

To assemble:
4. Heat the oven to 375°F. Layer sauce, noodles and filling in a 9x13-inch dish.
5. Bake for 45 minutes.
6. Serve.

End of recipe

Let me know if you'd like a vegetarian version!`

/** Appendix A2: the prompt's example reply rendered by markdown-it with soft
 * breaks, selected and copied in Chromium. */
export const SOFT_BREAK_COPY = `Copy this whole message into Feast Planner.

Feast Planner recipe v1 Title: Tomato Soup Description: A quick, creamy soup for cold nights. Servings: 4 Prep time: 10 minutes Cook time: 25 minutes Total time: 35 minutes Labels: dinner

Ingredients:

For the soup:

2 tbsp olive oil
1 onion, chopped
1 (28 oz) can crushed tomatoes
salt, to taste
For serving:

1/4 cup cream
Steps:

For the soup:

Heat the oil in a large pot over medium heat.
Add the onion and cook until soft, about 8 minutes.
Add the tomatoes, cover and simmer for 15 minutes.
Blend until smooth, and season with salt.
For serving: 5. Ladle into bowls and swirl in the cream.

End of recipe

Let me know if you'd like any changes!`

/** Appendix A1 rendered by markdown-it with soft breaks, then selected and
 * copied in Chromium: a list that starts after 1 joins the heading above it. */
export const OUR_FORMAT_SELECTION_COPY = `Great, I have everything I need! Here's your recipe:

Copy this whole message into Feast Planner.

Feast Planner recipe v1 Title: Grandma's Lasagna Description: Rich beef lasagna for Sunday dinner. Servings: 8 Prep time: 30 minutes Cook time: 75 minutes Labels: dinner, Pasta

Ingredients:

For the sauce:

1 lb ground beef
1 (28 oz) can crushed tomatoes
2 cloves garlic, minced
salt, to taste
For the filling:

15 oz ricotta
1 egg
a pinch of nutmeg
Steps:

For the sauce:

Brown the beef in a large skillet over medium heat, about 8 minutes.
Add the garlic and tomatoes and simmer for 20 minutes. Season with salt.
For the filling: 3. Mix the ricotta, egg and nutmeg.

To assemble: 4. Heat the oven to 375°F. Layer sauce, noodles and filling in a 9x13-inch dish. 5. Bake for 45 minutes. 6. Serve.

End of recipe

Let me know if you'd like a vegetarian version!`

/** Appendix A3: a ChatGPT answer copied with its copy button, in Markdown. */
export const CHATGPT_MARKDOWN = `Absolutely! Here's a cozy recipe based on what you told me.

# 🍲 Chicken Tortilla Soup

**Serves:** 6 | **Prep:** 15 min | **Cook:** 35 min

## 🛒 Ingredients

### For the soup
- **2 tbsp** olive oil
- **1** onion, diced
- **3 cloves** garlic, minced
- **1 lb** chicken breasts
- **4 cups** chicken broth
- **1 (15 oz) can** black beans, drained
- Salt and pepper to taste

### To serve
- Tortilla chips, for serving
- Fresh cilantro

---

## 👩‍🍳 Instructions

1. **Sauté:** Heat the oil in a large pot over medium heat. Add the onion and cook for 5 minutes.
2. Add the garlic and cook for 1 minute.
3. Add the chicken and broth. Simmer for 20 minutes, until the chicken is cooked.
4. Shred the chicken, return it to the pot with the beans, and heat through.
5. Serve topped with chips and cilantro.

## 💡 Tips
- Add a squeeze of lime.

Enjoy! Would you like a slow-cooker version?`

/** Appendix A4: a chat's rendered answer selected and copied in Chromium,
 * which loses the list numbers, indentation and some blank lines. */
export const SELECTION_COPY = `Sure! Here’s a classic recipe for Banana Bread 🍌:

Ingredients
Filling

3 ripe bananas
1/3 cup butter, melted
salt, to taste
For serving:
1/4 cup cream
Instructions
Preheat the oven to 350°F.
Mash the bananas.
Use a fork.
Bake for 60 minutes.
Enjoy! Would you like a vegan version?

Ingredient\tAmount
Flour\t2 cups`

/** Appendix A5: a Gemini-style answer in Markdown. */
export const GEMINI_MARKDOWN = `Here is the recipe for **Classic Pancakes**:

**Yield:** 8 pancakes
**Prep time:** 10 minutes
**Cook time:** 15 minutes

**Ingredients:**

* **Dry ingredients:**
    * 1 1/2 cups all-purpose flour
    * 3 1/2 tsp baking powder
    * 1 tbsp sugar
    * Salt: 1/4 tsp
* **Wet ingredients:**
    * 1 1/4 cups milk
    * 1 egg
    * Butter: 3 tbsp, melted

**Instructions:**

1. **Mix the dry ingredients:** In a large bowl, whisk together the flour, baking powder, sugar and salt.
2. **Add the wet ingredients:** Make a well in the center and pour in the milk, egg and melted butter. Mix until smooth.
3. **Cook:** Heat a lightly oiled griddle over medium-high heat. Pour 1/4 cup of batter for each pancake and cook until golden on both sides.

Enjoy your pancakes!`
// The one-line cases

/** Our JSON, with an ingredient in parts and a group, and a link to ignore. */
export const OUR_JSON = `Here's the recipe as JSON:

{
  "title": "Weeknight Chili",
  "description": "A quick chili for busy nights.",
  "servings": 6,
  "prepTime": 15,
  "cookTime": "45 minutes",
  "labels": ["dinner"],
  "url": "https://chili.example.com/",
  "ingredients": [
    { "item": "ground beef", "amount": 1, "unit": "lb" },
    { "item": "chicken broth", "amount": 2, "unit": "cups", "notes": "warm" },
    {
      "section": "To serve",
      "items": ["1 cup shredded cheddar", "sour cream, for serving"]
    }
  ],
  "steps": [
    "Brown the beef in a large pot over medium heat, about 8 minutes.",
    "Add the broth and simmer for 30 minutes.",
    { "section": "To serve", "steps": ["Top each bowl with cheddar and sour cream."] }
  ]
}`

/** schema.org's Recipe in a JSON fence, with a link, a picture and an escaped quote. */
export const SCHEMA_ORG_FENCE = `Sure! Here it is as schema.org JSON:

\`\`\`json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "name": "Brownies", "url": "https://brownies.example.com/" },
    {
      "@type": "Recipe",
      "name": "Fudgy Brownies",
      "url": "https://brownies.example.com/",
      "image": "https://brownies.example.com/brownies.jpg",
      "author": { "@type": "Person", "name": "Sam" },
      "recipeYield": ["16", "16 brownies"],
      "prepTime": "PT15M",
      "cookTime": "PT25M",
      "recipeCategory": "Dessert",
      "recipeIngredient": [
        "1/2 cup butter, melted",
        "1 cup sugar",
        "2 eggs",
        "1/3 cup cocoa powder",
        "1/2 cup flour"
      ],
      "recipeInstructions": [
        { "@type": "HowToStep", "text": "Heat the oven to 350°F and grease an 8\\" pan." },
        { "@type": "HowToStep", "text": "Whisk the butter, sugar and eggs, then stir in the cocoa and flour." },
        { "@type": "HowToStep", "text": "Bake for 25 minutes, until set." }
      ]
    }
  ]
}
\`\`\`

Let me know if you'd like a frosting!`

/** Our format, flattened onto one line. */
export const FLATTENED =
  'Feast Planner recipe v1 Title: Quick Guacamole Servings: 4 Prep time: 10 minutes Ingredients: - 3 ripe avocados - 1 lime, juiced - 1/2 tsp salt - 2 tbsp chopped cilantro Steps: 1. Mash the avocados in a bowl with a fork. 2. Stir in the lime juice, salt and cilantro. 3. Serve right away with tortilla chips. End of recipe'

/** A whole chat: the prompt, the assistant's questions, and its answer. */
export const WHOLE_CHAT = `You said:
${RECIPE_PROMPT}

ChatGPT said:
Great! Which recipe are we writing down today?

You said:
My mom's banana muffins. Mash 3 bananas, mix in a third of a cup of melted butter, 3/4 cup of sugar, an egg, a teaspoon of baking soda and 1 1/2 cups of flour, and bake.

ChatGPT said:
Sounds delicious! How many muffins does it make, how hot is the oven, and how long do they bake?

You said:
12 muffins, 350°F for 20 minutes. Prep is about 10 minutes.

ChatGPT said:
Copy this whole message into Feast Planner.

Feast Planner recipe v1
Title: Banana Muffins
Description: My mom's banana muffins.
Servings: 12
Prep time: 10 minutes
Cook time: 20 minutes
Labels: breakfast

Ingredients:

- 3 ripe bananas
- 1/3 cup butter, melted
- 3/4 cup sugar
- 1 egg
- 1 tsp baking soda
- 1 1/2 cups flour

Steps:

1. Heat the oven to 350°F and line a 12-cup muffin tin.
2. Mash the bananas, then mix in the butter, sugar and egg.
3. Stir in the baking soda and flour until just combined.
4. Fill the cups and bake for 20 minutes, until golden.

End of recipe

Let me know if you'd like any changes!`

/** A chat whose prompt was cut short, with no last line, then a Markdown answer. */
export const TRUNCATED_PROMPT_CHAT = `${RECIPE_PROMPT.slice(0, RECIPE_PROMPT.indexOf('THE FORMAT'))}
Show more

ChatGPT said:
Here's your recipe:

## Garlic Butter Rice

Serves: 4
Cook: 20 min

### Ingredients
- 1 cup rice
- 2 cups water
- 2 tbsp butter
- 2 cloves garlic, minced
- salt, to taste

### Steps
1. Melt the butter in a pot and cook the garlic for 1 minute.
2. Add the rice and water, bring to a boil, then cover and simmer for 18 minutes.
3. Fluff with a fork and season with salt.`

/**
 * A selection copy of a chat whose prompt was shown as Markdown, which
 * joined its last two lines, then a plain-text answer.
 */
export const JOINED_PROMPT_CHAT = `You said:

${RECIPE_PROMPT.replace("Let's start.\n", "Let's start. ")}

Gemini said:

Got it! Here's your recipe written out:

Nana's Chocolate Chip Cookies
Makes: about 24 cookies

Ingredients
2 1/4 cups all-purpose flour
1 tsp baking soda
1 cup butter, softened
2 cups chocolate chips
Directions
Preheat the oven to 375°F.
Beat the butter, then mix in the flour, baking soda and chips.
Bake for 10 minutes, until golden.`

const lemonBars = (
  servings: number,
  zest: string,
) => `Copy this whole message into Feast Planner.

Feast Planner recipe v1
Title: Lemon Bars
Servings: ${servings}
Prep time: 15 minutes
Cook time: 40 minutes

Ingredients:

- 1 cup flour
- 1/2 cup butter, softened
- 2 eggs
- 1 cup sugar
- 1/3 cup lemon juice${zest}

Steps:

1. Heat the oven to 350°F.
2. Press the flour and butter into a 9-inch pan and bake for 20 minutes.
3. Whisk the eggs, sugar and lemon juice, pour over the crust and bake for 20 minutes.

End of recipe`

/** Two versions in our format, the second after a change. */
export const TWO_VERSIONS = `${lemonBars(12, '')}

You said:
Make it 16 bars and add lemon zest.

ChatGPT said:
${lemonBars(16, '\n- 1 tbsp lemon zest')}`

/** Cinnamon rolls, then a frosting with its own lists. */
export const ROLLS_AND_FROSTING = `Here's a recipe for **Cinnamon Rolls** with a cream cheese frosting!

## Cinnamon Rolls

Prep: 30 min | Cook: 25 min | Serves: 12

### Ingredients
- 1 cup warm milk
- 2 1/4 tsp instant yeast
- 1/4 cup sugar
- 3 cups all-purpose flour
- 1/2 cup butter, softened
- 1 tbsp cinnamon

### Instructions
1. Stir the yeast and sugar into the warm milk and let it stand for 5 minutes.
2. Mix in the flour and knead for 8 minutes, until smooth.
3. Let the dough rise for 1 hour, until doubled.
4. Roll out the dough, spread with butter and cinnamon, and roll it up.
5. Cut into 12 rolls and bake at 350°F for 25 minutes.

## Cream Cheese Frosting

### Ingredients
- 4 oz cream cheese, softened
- 1 cup powdered sugar
- 1 tsp vanilla extract

### Instructions
1. Beat the cream cheese until smooth.
2. Beat in the sugar and vanilla, and spread over the warm rolls.

Enjoy!`

/** An answer with no list titles at all. */
export const NO_TITLES = `Here's your Lemon Garlic Shrimp recipe:

Lemon Garlic Shrimp
Serves 2

1 lb shrimp, peeled
2 tbsp butter
3 cloves garlic, minced
1 lemon, juiced
salt, to taste

Melt the butter in a large skillet over medium heat.
Add the garlic and cook for 1 minute, until fragrant.
Add the shrimp and cook for 2 to 3 minutes a side, until pink.
Stir in the lemon juice and season with salt.`

/** A chat line as the ingredients' title, and numbered steps with no title. */
export const CHAT_LINE_TITLE = `Here's what you'll need for 4 people:

- 1 lb spaghetti
- 2 tbsp olive oil
- 4 cloves garlic, sliced
- 1/2 tsp red pepper flakes
- salt, to taste

1. Cook the spaghetti in salted boiling water until al dente, about 10 minutes.
2. Meanwhile, warm the oil in a large skillet over low heat and add the garlic and pepper flakes.
3. Cook until the garlic is golden, about 3 minutes.
4. Toss the spaghetti with the garlic oil and season with salt.

Enjoy!`

// The problem cases

/** The prompt, and the assistant's first question after it. */
export const PROMPT_THEN_QUESTION = `${RECIPE_PROMPT}

What recipe shall we write down?`

/** The ingredients so far, and the assistant's questions about the rest. */
export const RECAP_THEN_QUESTIONS = `Great start! Here's what I have so far for your banana bread:

- 3 ripe bananas
- 1/3 cup melted butter
- 1 egg
- flour (amount?)

A few questions before I write it out:

1. How much flour do you use?
2. What temperature do you bake it at, and for how long?
3. What size loaf pan?`

/** A method on one line longer than a step can be. */
export const LONG_METHOD_LINE = `Ingredients:
- 2 cups flour
- 1 cup water

Steps:
${'Mix and knead the dough until it is smooth. '.repeat(100).slice(0, 4001)}`

/** Our JSON, with a step of 4,001 characters. */
export const LONG_JSON_STEP = JSON.stringify({
  title: 'Bread',
  ingredients: ['2 cups flour'],
  steps: [
    'Mix and knead the dough until it is smooth. '.repeat(100).slice(0, 4001),
  ],
})

/** Only chat. */
export const CHAT_ONLY =
  'Sure, I can help with that. Tell me about the recipe you have in mind.'

/** Steps without ingredients. */
export const STEPS_ONLY = `Steps:
1. Mix the flour and water in a bowl.
2. Knead for 10 minutes, until smooth.`

/** Ingredients without steps. */
export const INGREDIENTS_ONLY = `Ingredients:
- 2 cups flour
- 1 cup water
- 1 tsp salt`

const numbered = (count: number, line: (n: number) => string) =>
  Array.from({ length: count }, (_, index) => line(index + 1)).join('\n')

/** 201 ingredients. */
export const MANY_INGREDIENTS = `Ingredients:
${numbered(201, n => `- ${n} g spice number ${n}`)}

Steps:
1. Mix everything together in a large bowl.`

const stirStep = (n: number) => `${n}. Stir the dough for ${n} seconds.`

/** 101 steps. */
export const MANY_STEPS = `Ingredients:
- 2 cups flour
- 1 cup water

Steps:
${numbered(101, stirStep)}`

// The worst cases for the reader's time, at any size, as its time is read
// at the most that's read and at a quarter of that

/** The start of bold that never ends, `count` times: 4 characters each. */
export const boldRun = (count: number) => '**a '.repeat(count)

/** The prompt's first line, `count` times. */
export const promptFirstRun = (count: number) =>
  `${PROMPT_FIRST}\n`.repeat(count)

/** `count` short lines under an ingredients title. */
export const shortLines = (count: number) =>
  `Ingredients:\n- 1 cup flour\n${'A\n'.repeat(count)}`

/** A list's title, `count` times. */
export const listTitles = (count: number) => 'Steps:\n'.repeat(count)

/** Steps of `length` characters without numbers: 3,999 is just short of long. */
export const unnumberedLines = (length: number) => {
  const step = `Stir ${'**a** '.repeat(Math.ceil(length / 6))}`.slice(0, length)
  return `Ingredients:
- 1 cup flour

Steps:
${Array.from({ length: 24 }, () => step).join('\n')}`
}

/** A link followed by `count` closing brackets that close nothing. */
export const linkBrackets = (count: number) =>
  `https://soup.example.com/${')'.repeat(count)}`

/** One paragraph of `length` characters. */
export const longParagraph = (length: number) =>
  'Stir the sauce and taste it often. '
    .repeat(Math.ceil(length / 35))
    .slice(0, length)

/** Our JSON, with a method of one paragraph of `length` characters. */
export const jsonParagraph = (length: number) =>
  JSON.stringify({
    title: 'Bread',
    ingredients: ['2 cups flour'],
    steps: longParagraph(length),
  })

/**
 * Steps of `length` characters, full of Markdown's marks. 25 of them, not
 * the spec's 30: 30 of 3,900 would pass the 100,000 character cap and never
 * be read.
 */
export const longLines = (length: number) => {
  const marks = '**a *b _c __d '.repeat(Math.ceil(length / 14))
  const step = (n: number) => `${n}. ${marks}`.slice(0, length)
  return `Ingredients:
- 1 cup flour
- 1 cup water

Steps:
${numbered(25, step)}`
}

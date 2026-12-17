import { cleanLine } from './clean-lines'
import {
  chatTitleOf,
  isAfterStepsLine,
  isChatLine,
  isEndLine,
  isNoteLine,
  isSignOff,
  isStartLine,
  isTimeOrServingsLabel,
  labelOf,
  listTitleOf,
  looksLikeTitle,
  promptKey,
  stillMissingOf,
  strippedOf,
} from './line-kinds'

describe('listTitleOf', () => {
  it.each([
    ['Ingredients', { list: 'ingredients' }],
    ['## Ingredients:', { list: 'ingredients' }],
    ['**Ingredient list**', { list: 'ingredients' }],
    ["What you'll need", { list: 'ingredients' }],
    ['You will need the following:', { list: 'ingredients' }],
    ['Ingredients (Serves 4):', { list: 'ingredients', servings: '4' }],
    [
      'Ingredients for 4 servings',
      { list: 'ingredients', servings: '4 servings' },
    ],
    ['### Instructions', { list: 'steps' }],
    ['Method:', { list: 'steps' }],
    ['How to make it', { list: 'steps' }],
    ['Step-by-step guide', { list: 'steps' }],
    ["Let's cook!", undefined],
    ["## Let's Cook!", { list: 'steps' }],
    ["Let's cook", { list: 'steps' }],
    ['Cooking method', { list: 'steps' }],
    [
      'Ingredients for the frosting:',
      { list: 'ingredients', part: 'For the frosting' },
    ],
    ['Ingredients for dough', { list: 'ingredients', part: 'For the dough' }],
    [
      'Frosting Ingredients',
      { list: 'ingredients', part: 'Frosting ingredients' },
    ],
    ['Steps for the glaze', { list: 'steps', part: 'For the glaze' }],
    ['Main ingredients', { list: 'ingredients' }],
    ['Step-by-step instructions', { list: 'steps' }],
    ['Here are the ingredients', { list: 'ingredients' }],
    ['Ingredients for 6 people', { list: 'ingredients', servings: '6 people' }],
    ["Grandma's ingredients", { list: 'ingredients' }],
    ['Very many different kinds of ingredients', { list: 'ingredients' }],
    ['Mix the dry ingredients', undefined],
    [
      'Whisk the wet ingredients together until they are smooth and creamy',
      undefined,
    ],
    ['1. Ingredients', undefined],
    ['Ingredients: 2 eggs', undefined],
    ['1 tbsp olive oil Steps:', undefined],
    ['### Ingredients (Metric)', { list: 'ingredients', units: true }],
    ['Ingredients (for the cake):', { list: 'ingredients' }],
    ['### Storage Instructions', undefined],
    ['a pinch of salt Ingredients', undefined],
    ['Sauce', undefined],
    [
      `Ingredients for the ${'a'.repeat(60)}`,
      expect.objectContaining({ list: 'ingredients' }),
    ],
    [`Ingredients for the ${'a'.repeat(61)}`, undefined],
  ])('reads %p', (text, title) => {
    expect(listTitleOf(cleanLine(text))).toEqual(title)
  })
})

describe('chatTitleOf', () => {
  it.each([
    [
      "Here's what you'll need for 4 people:",
      { list: 'ingredients', servings: '4' },
    ],
    ['These are the ingredients:', { list: 'ingredients' }],
    ["Here's how to make it:", { list: 'steps' }],
    ["Now let's cook:", { list: 'steps' }],
    ["Here's what you'll need.", undefined],
    ['Here is a great dinner idea:', undefined],
    [`These are the ingredients, ${'a'.repeat(92)}:`, { list: 'ingredients' }],
    [`These are the ingredients, ${'a'.repeat(93)}:`, undefined],
  ])('reads %p', (text, title) => {
    expect(chatTitleOf(cleanLine(text))).toEqual(title)
  })
})

describe('isChatLine', () => {
  it.each([
    "Here's your recipe:",
    'Here is the recipe for **Classic Pancakes**:',
    'Sure!',
    'Sure',
    'Absolutely, here it is',
    'Great - here you go',
    'Perfect—here it is',
    'ChatGPT said:',
    'You said',
    'Copy this whole message into Feast Planner.',
    'Below is the recipe.',
    "And here's the spicy version you asked about:",
    'Now, here is the frosting:',
  ])('reads %p as chat', text => {
    expect(isChatLine(cleanLine(text))).toBe(true)
  })

  it.each([
    'Perfect Roast Chicken',
    'Great Northern Bean Soup',
    'Sure-Fire Chili',
    '2 cups flour',
    'Heat the oven to 350°F.',
    'And Here We Go Chili',
  ])('reads %p as not chat', text => {
    expect(isChatLine(cleanLine(text))).toBe(false)
  })
})

describe('isSignOff', () => {
  it.each([
    ['Enjoy!', true],
    ['Enjoy your bread! 🍌', true],
    ['Would you like a vegan version?', true],
    ['If you want, I can also make it vegan.', true],
    ['You can also ask me to convert it to metric!', true],
    ['Hope you enjoy it!', true],
    ['Have fun cooking!', true],
    ['If you want it spicier, add chili flakes.', false],
    ['6. Serve warm and enjoy!', false],
    ['Serve warm and enjoy!', false],
    ['1. Is the oven hot?', false],
  ])('reads %p as a sign-off: %p', (text, signOff) => {
    expect(isSignOff(cleanLine(text))).toBe(signOff)
  })
})

describe('labelOf', () => {
  it.each([
    ['Servings: 4', { key: 'servings', value: '4' }],
    ['Serves 4', { key: 'servings', value: '4' }],
    ['Makes about 12 rolls', { key: 'servings', value: 'about 12 rolls' }],
    ['- **Prep time:** 10 minutes', { key: 'prep', value: '10 minutes' }],
    ['Cooking time: 1 hour', { key: 'cook', value: '1 hour' }],
    ['Baking time: 25 min', { key: 'cook', value: '25 min' }],
    ['Ready in 45 minutes', { key: 'total', value: '45 minutes' }],
    ['Labels: dinner, pasta', { key: 'labels', value: 'dinner, pasta' }],
    ['Recipe name: Soup', { key: 'title', value: 'Soup' }],
    ['About: A quick soup.', { key: 'description', value: 'A quick soup.' }],
    [
      'Source: https://example.com',
      { key: 'source', value: 'https://example.com' },
    ],
    ['Serves the whole family', undefined],
    ['Makes a great lunch', undefined],
    ['about 30 minutes total, serves 4', undefined],
    ['Bake until golden.', undefined],
    [
      `About: ${'a'.repeat(193)}`,
      { key: 'description', value: 'a'.repeat(193) },
    ],
    [`About: ${'a'.repeat(194)}`, undefined],
  ])('reads %p', (text, label) => {
    expect(labelOf(cleanLine(text))).toEqual(label)
  })

  it.each([
    ['Total time: 45 minutes', false, true],
    ['Serves 4', true, false],
    ['Serves: 4', true, true],
    ['Labels: dinner', false, false],
  ])('reads %p, colon %p, as a time or servings: %p', (text, colon, read) => {
    expect(isTimeOrServingsLabel(cleanLine(text), colon)).toBe(read)
  })
})

describe('markers and notes', () => {
  it.each([
    [isStartLine, 'Feast Planner recipe v1', true],
    [isStartLine, '**FeastPlanner Recipe V2**', true],
    [isStartLine, 'A Feast Planner recipe v1', false],
    [isEndLine, 'End of recipe', true],
    [isEndLine, 'End of the recipe.', true],
    [isEndLine, 'The end of recipe', false],
    [isNoteLine, 'Tip: Use cold butter.', true],
    [isNoteLine, 'Notes:', false],
    [isAfterStepsLine, '## Notes', true],
    [isAfterStepsLine, 'Equipment:', true],
    [isAfterStepsLine, 'For the glaze', false],
  ])('%p reads %p as %p', (test, text, read) => {
    expect(test(cleanLine(text))).toBe(read)
  })

  it.each([
    [
      'Still missing: oven temperature, pan size',
      ['oven temperature', 'pan size'],
    ],
    ['Missing: none', []],
    ['Still missing:', []],
    ['Missing the point', undefined],
  ])('reads %p as missing %p', (text, items) => {
    expect(stillMissingOf(cleanLine(text))).toEqual(items)
  })
})

describe('text', () => {
  it.each([
    ['## Ingredients (Serves 4):', 'Ingredients'],
    ['- Sauce:', 'Sauce'],
    ['Dough (makes 2)', 'Dough'],
  ])('strips %p to %p', (text, stripped) => {
    expect(strippedOf(text)).toBe(stripped)
  })

  it('compares prompt lines without case, bullets or curly quotes', () => {
    expect(promptKey('- If You CAN’T   tell')).toBe("if you can't tell")
  })

  it.each([
    ['Lemon Garlic Shrimp', true],
    ['Spaghetti and Meatballs', true],
    ['Mac & Cheese', true],
    ['Heat the oven to 350°F', false],
    ['Lemon Garlic Shrimp.', false],
    ['Sauce:', false],
    ['', false],
  ])('reads %p as a title: %p', (text, title) => {
    expect(looksLikeTitle(text)).toBe(title)
  })
})

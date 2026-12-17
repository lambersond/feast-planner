import { cleanLines } from './clean-lines'
import { labelsOf, readHead, titleAroundRecipe } from './read-head'

const headOf = (text: string) => readHead(cleanLines(text))

describe('readHead', () => {
  it.each([
    ['the Title label', 'Sure!\n# Not this\nTitle: Tomato Soup', 'Tomato Soup'],
    [
      'the first heading',
      "Here's your recipe:\n## Tomato Soup\n### Notes",
      'Tomato Soup',
    ],
    ['a line all in bold', 'Sure!\n**Tomato Soup**', 'Tomato Soup'],
    [
      "a chat line's bold span",
      "Here's a simple and delicious **Chicken Stir-Fry** recipe 🍗:",
      'Chicken Stir-Fry',
    ],
    [
      'the Title Case words before "recipe"',
      "Here's a simple and delicious Chicken Stir-Fry recipe 🍗:",
      'Chicken Stir-Fry',
    ],
    [
      'the Title Case words after "recipe for"',
      "Here's a classic recipe for Banana Bread:",
      'Banana Bread',
    ],
  ])('takes the title from %s', (_name, text, title) => {
    expect(headOf(text)).toMatchObject({ title, guessed: false })
  })

  it('skips headings that are labels, list titles or chat', () => {
    expect(
      headOf("## Serves 4\n## Ingredients\n**Here's the recipe:**\n## Pie")
        .title,
    ).toBe('Pie')
  })

  it('guesses the Title Case line nearest the ingredients', () => {
    expect(headOf('Lemon Garlic Shrimp\nQuick Dinner Idea\n')).toEqual({
      title: 'Quick Dinner Idea',
      guessed: true,
      description: '',
      labels: {},
    })
  })

  it('has no title when nothing reads as one', () => {
    expect(headOf('Sure! This one is easy.\nmy favourite')).toMatchObject({
      title: '',
      guessed: false,
    })
  })

  it.each([
    [
      'the Description label',
      'Title: Soup\nDescription: Warming.\nA line about it.',
      'Warming.',
    ],
    [
      'the lines after the title',
      'Before it.\n## Soup\nWarming and quick.\n- Ready in a flash\nServes: 4\nEnjoy!',
      'Warming and quick. Ready in a flash',
    ],
    ['nothing but the title again', "Here's your Soup recipe:\nSoup", ''],
    [
      'only the last message of a copied chat',
      "You said:\nabout 30 minutes total, serves 4\nChatGPT said:\nHere's your recipe:",
      '',
    ],
  ])('takes the description from %s', (_name, text, description) => {
    expect(headOf(text).description).toBe(description)
  })
})

describe('labelsOf', () => {
  it('keeps the first of each label, never the source', () => {
    expect(
      labelsOf(
        cleanLines(
          'Serves 4\nServings: 6\nSource: https://example.com\nMakes about 1 cup\nPrep: 10 min',
        ),
      ),
    ).toEqual({ servings: '4', prep: '10 min' })
  })

  it("reads a copied chat's labels from its last message", () => {
    expect(
      headOf(
        'You said:\nMakes 12 muffins, bake 25 min\nChatGPT said:\nWant me to double it?\nYou said:\nyes\nChatGPT said:\nBlueberry Muffins\nMakes: 24 muffins',
      ).labels,
    ).toEqual({ servings: '24 muffins' })
  })

  it('reads only the labels asked for', () => {
    expect(
      labelsOf(cleanLines('Serves 4\nTitle: Soup'), new Set(['title'])),
    ).toEqual({ title: 'Soup' })
  })
})

describe('titleAroundRecipe', () => {
  it.each([
    ['Here is my Mac and Cheese recipe!', 'Mac and Cheese'],
    [
      'Here is a recipe for Spaghetti and Meatballs, serves 4',
      'Spaghetti and Meatballs',
    ],
    ['Here is a recipe for you', ''],
    ['Here is a great dinner', ''],
  ])('reads %p as %p', (text, title) => {
    expect(titleAroundRecipe(text)).toBe(title)
  })
})

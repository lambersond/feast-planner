import { cleanLines } from './clean-lines'
import { EXAMPLE_INTRO, PROMPT_FIRST, PROMPT_LAST } from './constants'
import { findRecipes, looksLikeRecipe, removePrompt } from './find-recipe'
import { normalizeText, rejoinLines } from './normalize-text'
import { RECIPE_PROMPT } from './recipe-prompt'
import {
  NO_TITLES,
  ROLLS_AND_FROSTING,
  TRUNCATED_PROMPT_CHAT,
  TWO_VERSIONS,
} from './samples'
import type { FoundRecipe, PastedLine } from './types'

const linesOf = (text: string) => rejoinLines(cleanLines(normalizeText(text)))
const textsOf = (lines: PastedLine[]) =>
  lines.map(line => line.text).filter(Boolean)
const removed = (text: string) => removePrompt(linesOf(text))
const found = (text: string) => findRecipes(linesOf(text))

// A recipe's lists in order, each with its section and how many lines it has
const listsOf = (recipe: FoundRecipe) =>
  recipe.blocks.map(block => [
    block.list,
    block.section,
    textsOf(block.lines).length,
  ])

const TOAST = `Ingredients:
- 2 slices bread
- 1 tbsp butter

Steps:
1. Toast the bread until golden.
2. Spread with the butter.`

describe('removePrompt', () => {
  it('takes out the whole prompt, and says so', () => {
    const { lines, removed: wasRemoved } = removed(
      `${RECIPE_PROMPT}\n\nOk!\n\n${TOAST}`,
    )

    expect(wasRemoved).toBe(true)
    expect(textsOf(lines)).toEqual(['Ok!', ...textsOf(linesOf(TOAST))])
  })

  it('keeps the recipe after a prompt cut short', () => {
    const { lines } = removed(TRUNCATED_PROMPT_CHAT)

    expect(textsOf(lines)).toEqual(
      expect.arrayContaining(['## Garlic Butter Rice', '- 1 cup rice']),
    )
    expect(textsOf(lines)).not.toContain(PROMPT_FIRST)
  })

  it('takes out an older prompt from its first line to its last', () => {
    const { lines } = removed(
      `${PROMPT_FIRST}\nAn instruction we no longer give.\n${PROMPT_LAST}\n${TOAST}`,
    )

    expect(textsOf(lines)).toEqual(textsOf(linesOf(TOAST)))
  })

  it('takes out the example after its intro, and only that', () => {
    const { lines } = removed(
      `${EXAMPLE_INTRO}\nFeast Planner recipe v1\nTitle: Example\nEnd of recipe\nFeast Planner recipe v1\nTitle: Mine`,
    )

    expect(textsOf(lines)).toEqual([
      EXAMPLE_INTRO,
      'Feast Planner recipe v1',
      'Title: Mine',
    ])
  })

  it.each([
    ['a lone first line', `${PROMPT_FIRST}\n${TOAST}`],
    ['a lone last line', `${TOAST}\n${PROMPT_LAST}`],
    ['no prompt', TOAST],
  ])('keeps %s', (_name, text) => {
    expect(removed(text)).toEqual({ lines: linesOf(text), removed: false })
  })
})

describe('findRecipes', () => {
  it('reads the latest marked block, and counts the versions', () => {
    const { recipes, usedFormat, versions } = found(TWO_VERSIONS)

    expect({ usedFormat, versions, count: recipes.length }).toEqual({
      usedFormat: true,
      versions: 2,
      count: 1,
    })
    expect(textsOf(recipes[0].head)).toContain('Servings: 16')
    expect(listsOf(recipes[0])).toEqual([
      ['ingredients', undefined, 6],
      ['steps', undefined, 3],
    ])
  })

  it('reads a marked block that has no end line to the end', () => {
    const { recipes } = found(`Feast Planner recipe v1\nTitle: Toast\n${TOAST}`)

    expect(recipes[0].marked).toBe(true)
    expect(listsOf(recipes[0])).toEqual([
      ['ingredients', undefined, 2],
      ['steps', undefined, 2],
    ])
  })

  it('leaves out what follows the last end line', () => {
    const { recipes } = found(`${TOAST}\nEnd of recipe\n3. Not a step.`)

    expect(listsOf(recipes[0]).at(-1)).toEqual(['steps', undefined, 2])
  })

  it('finds lists without titles', () => {
    const { recipes } = found(NO_TITLES)

    expect(listsOf(recipes[0])).toEqual([
      ['ingredients', undefined, 5],
      ['steps', undefined, 4],
    ])
  })

  it.each([
    [
      'a chat line',
      "Here's what you'll need for 4 people:\n- 2 eggs\n- 1 tbsp butter\n\n1. Whisk the eggs well.",
      '4',
    ],
    [
      'an Ingredients title',
      'Ingredients (Serves 2):\n- 2 eggs\nSteps:\n1. Whisk the eggs well.',
      '2',
    ],
  ])('takes servings from %s', (_name, text, servings) => {
    expect(found(text).recipes[0].servings).toBe(servings)
  })

  it('finds a second recipe at a bare Ingredients title, headed by its heading', () => {
    const { recipes } = found(ROLLS_AND_FROSTING)

    expect(recipes).toHaveLength(2)
    expect(textsOf(recipes[1].head)).toEqual(['## Cream Cheese Frosting'])
  })

  it.each([
    [
      'two part titles of a list as sections',
      `Ingredients for the dough:\n- 2 cups flour\nIngredients for the glaze:\n- 1 cup sugar\n${TOAST.slice(TOAST.indexOf('Steps'))}`,
      [
        ['ingredients', 'For the dough', 1],
        ['ingredients', 'For the glaze', 1],
        ['steps', undefined, 2],
      ],
    ],
    [
      'a lone part title as the list',
      `Frosting ingredients:\n- 2 cups sugar\n- 2 tbsp milk\n${TOAST.slice(TOAST.indexOf('Steps'))}`,
      [
        ['ingredients', undefined, 2],
        ['steps', undefined, 2],
      ],
    ],
  ])('reads %s', (_name, text, lists) => {
    const { recipes } = found(text)

    expect(recipes).toHaveLength(1)
    expect(listsOf(recipes[0])).toEqual(lists)
  })

  it('finds no recipe in chat', () => {
    expect(found('Sure! What would you like to cook?').recipes).toEqual([])
  })
})

describe('looksLikeRecipe', () => {
  it.each([
    [TOAST, true],
    ['## Ingredients', true],
    ['Check out this Pin!\nhttps://pin.it/x', false],
    ['https://example.com/recipes/toast', false],
  ])('reads %p as a recipe: %p', (text, recipe) => {
    expect(looksLikeRecipe(text)).toBe(recipe)
  })
})

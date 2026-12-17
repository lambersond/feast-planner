import { cleanLines } from './clean-lines'
import {
  amountFirst,
  preparedLine,
  readIngredients,
} from './pasted-ingredients'

const read = (text: string, steps: string[] = [], section?: string) =>
  readIngredients(
    [{ list: 'ingredients', section, lines: cleanLines(text) }],
    new Set(steps),
  )
const rowsOf = (text: string, steps?: string[]) => read(text, steps).rows

describe('readIngredients', () => {
  it('ends the list at an Equipment heading, its lines notes', () => {
    expect(
      read('- 2 cups flour\n## Equipment\n- 9x13-inch baking dish'),
    ).toEqual({
      rows: [{ quantity: '2 cups', name: 'flour' }],
      notes: ['9x13-inch baking dish'],
      labels: {},
      long: false,
    })
  })

  it('keeps a note line, and what an after-steps heading says after its colon', () => {
    expect(
      read(
        '- 2 eggs\nTip: Use them cold.\nEquipment: a 9x13-inch dish\n- a whisk',
      ).notes,
    ).toEqual(['Tip: Use them cold.', 'a 9x13-inch dish', 'a whisk'])
  })

  it.each([
    [
      'Markdown',
      '| Ingredient | Amount | Notes |\n|---|---|---|\n| Flour | 2 cups | sifted |\n| Eggs | 3 | |',
    ],
    ['tabs', 'Item\tQty\tNotes\nFlour\t2 cups\tsifted\nEggs\t3\t'],
    [
      'Markdown, with "to taste" as an amount',
      '| Ingredient | Amount | Notes |\n|---|---|---|\n| Flour | 2 cups | sifted |\n| Eggs | 3 | |\n| Salt and pepper | To taste | |',
      [{ quantity: '', name: 'Salt and pepper, to taste' }],
    ],
    [
      'Markdown, with other names for the amount',
      '| Ingredient | Measurement | Notes |\n|---|---|---|\n| Flour | 2 cups | sifted |\n| Eggs | 3 | |',
    ],
    [
      'Markdown, with amounts in two units',
      '| Ingredient | Amount (US) | Notes |\n|---|---|---|\n| Flour | 2 cups | sifted |\n| Eggs | 3 | |',
    ],
  ])('reads a table in %s', (_name, text, more = []) => {
    expect(rowsOf(text)).toEqual([
      { quantity: '2 cups', name: 'Flour, sifted' },
      { quantity: '3', name: 'Eggs' },
      ...more,
    ])
  })

  it("leaves out a table's header and dashes when its columns aren't known", () => {
    expect(rowsOf('| Item | What |\n|---|---|\n- 2 cups flour')).toEqual([
      { quantity: '2 cups', name: 'flour' },
    ])
  })

  it('reads short lines as headings, as a selection copy leaves them (A4)', () => {
    expect(
      rowsOf(
        'Filling\n3 ripe bananas\nKosher salt\n1 tsp vanilla\n\nTopping\n\n2 tbsp sugar',
      ),
    ).toEqual([
      { quantity: '3', name: 'ripe bananas', section: 'Filling' },
      { quantity: '', name: 'Kosher salt', section: 'Filling' },
      { quantity: '1 tsp', name: 'vanilla', section: 'Filling' },
      { quantity: '2 tbsp', name: 'sugar', section: 'Topping' },
    ])
  })

  it("reads a sub-list's title as a heading, when the list starts with one", () => {
    expect(
      rowsOf(
        'Cake\n2 cups flour\n3 cups grated carrots\nFrosting\n8 oz cream cheese',
      ),
    ).toEqual([
      { quantity: '2 cups', name: 'flour', section: 'Cake' },
      { quantity: '3 cups', name: 'grated carrots', section: 'Cake' },
      { quantity: '8 oz', name: 'cream cheese', section: 'Frosting' },
    ])
    expect(rowsOf('2 cups flour\nSalt\n1 tsp vanilla')).toEqual([
      { quantity: '2 cups', name: 'flour' },
      { quantity: '', name: 'Salt' },
      { quantity: '1 tsp', name: 'vanilla' },
    ])
  })

  it('reads a short line the steps share as a heading', () => {
    expect(rowsOf('1 cup cream\nGlaze\nsugar', ['glaze'])).toEqual([
      { quantity: '1 cup', name: 'cream' },
      { quantity: '', name: 'sugar', section: 'Glaze' },
    ])
  })

  it("leaves out a heading with no ingredients under it, the steps' own", () => {
    expect(
      rowsOf('- 2 cups water\n- 1 tsp salt\n\n## Steps to Follow'),
    ).toEqual([
      { quantity: '2 cups', name: 'water' },
      { quantity: '1 tsp', name: 'salt' },
    ])
  })

  it.each([
    ['## Dry Ingredients', 'Dry Ingredients'],
    ['**FOR THE SAUCE**', 'For the sauce'],
    ['For the sauce:', 'For the sauce'],
  ])('reads %p as a section', (heading, section) => {
    expect(rowsOf(`${heading}\n- 1 cup flour`)).toEqual([
      { quantity: '1 cup', name: 'flour', section },
    ])
  })

  it.each([
    [
      'an unindented "or"',
      '- 1 cup sour cream\nor plain Greek yogurt',
      'sour cream, or plain Greek yogurt',
    ],
    [
      'an indented sub-bullet',
      '- 1 cup sour cream\n  - (optional)',
      'sour cream, (optional)',
    ],
  ])('adds %s to the line above', (_name, text, name) => {
    expect(rowsOf(text)).toEqual([{ quantity: '1 cup', name }])
  })

  it('reads how many of a size', () => {
    expect(rowsOf('- 1 × 400 g tin chopped tomatoes')).toEqual([
      { quantity: '1 (400 g) tin', name: 'chopped tomatoes' },
    ])
  })

  it('reads servings and times with a colon, and leaves out chat', () => {
    const reading = read(
      "Serves: 4\nHere's what you need:\n- 2 eggs\nEnjoy!\nCook time: 5 min",
    )

    expect(reading.rows).toEqual([{ quantity: '2', name: 'eggs' }])
    expect(reading.labels).toEqual({ servings: '4', cook: '5 min' })
  })

  it('says when a line is too long, and leaves it out', () => {
    const reading = read(`- 2 eggs\n${'a'.repeat(4001)}`)

    expect(reading).toMatchObject({ long: true, rows: [{ name: 'eggs' }] })
  })

  it('puts a block in its section', () => {
    expect(read('- 2 eggs', [], 'For the dough').rows).toEqual([
      { quantity: '2', name: 'eggs', section: 'For the dough' },
    ])
  })
})

describe('preparedLine', () => {
  it.each([
    ['One 14-ounce can tomatoes', '1 14-ounce can tomatoes'],
    ['Twelve eggs', '12 eggs'],
    ['Someone else', 'Someone else'],
    ['pinch of salt', 'a pinch of salt'],
    ['Handful of basil', 'a handful of basil'],
    ['splash of milk', 'splash of milk'],
    ['Flour: 2 cups', '2 cups Flour'],
    ['1 × 400 g tin chopped tomatoes', '1 (400 g) tin chopped tomatoes'],
    ['2 x 400g tins tomatoes', '2 (400g) tins tomatoes'],
    ['2 x large eggs', '2 x large eggs'],
  ])('reads %p as %p', (text, prepared) => {
    expect(preparedLine(text)).toBe(prepared)
  })
})

describe('amountFirst', () => {
  it.each([
    ['Butter: 3 tbsp, melted', '3 tbsp Butter, melted'],
    ['Salt: 1/4 tsp', '1/4 tsp Salt'],
    ['Flour: 2 cups', '2 cups Flour'],
    ['Flour: 2 cups (250 g)', '2 cups (250 g) Flour'],
    ['Eggs – 2', '2 Eggs'],
    ['Optional: 1/2 cup walnuts', '1/2 cup walnuts, optional'],
    ['1 - 2 tsp chili flakes', '1 - 2 tsp chili flakes'],
    ['For the topping: 2 tbsp sugar', 'For the topping: 2 tbsp sugar'],
    ['Note: to taste', 'Note: to taste'],
    ['Size 2: 3 cups', 'Size 2: 3 cups'],
    ['Eggs: 3 large', '3 large Eggs'],
    ['Salt: to taste', 'Salt, to taste'],
    ['Butter – for the pan', 'Butter, for the pan'],
    ['Soy sauce (3 tbsp)', '3 tbsp Soy sauce'],
    ['Chicken breast (1 lb, diced)', '1 lb Chicken breast, diced'],
    ['Parsley (for garnish)', 'Parsley (for garnish)'],
    ['Onion, 1, chopped', '1 Onion, chopped'],
    ['Vegetable stock, 1 litre', '1 litre Vegetable stock'],
    ['Salt, to taste', 'Salt, to taste'],
    ['Eggs, at room temperature', 'Eggs, at room temperature'],
    ['2 cups flour, 1 at a time', '2 cups flour, 1 at a time'],
  ])('reads %p as %p', (text, line) => {
    expect(amountFirst(text)).toBe(line)
  })

  it('reads *   **Flour:** 2 cups as 2 cups of flour', () => {
    expect(rowsOf('*   **Flour:** 2 cups')).toEqual([
      { quantity: '2 cups', name: 'Flour' },
    ])
  })
})

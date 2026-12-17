import { cleanLines } from './clean-lines'
import { normalizeText, rejoinLines, unflatten } from './normalize-text'
import { FLATTENED } from './samples'

const textsOf = (text: string) =>
  rejoinLines(cleanLines(text)).map(line => line.text)

describe('normalizeText', () => {
  it.each([
    ['CRLF', 'a\r\nb', 'a\nb'],
    ['CR', 'a\rb', 'a\nb'],
    ['line and paragraph separators', 'a\u2028b\u2029c', 'a\nb\nc'],
    ['<br>', 'a<br>b<BR />c', 'a\nb\nc'],
    ['no-break spaces', '1\u00A0cup\u2007of\u202Fmilk', '1 cup of milk'],
    ['zero-width characters', 'sa\u200Blt\u00AD\uFEFF', 'salt'],
    ['fraction slashes', '1\u20442 cup, 3\u22154 tsp', '1/2 cup, 3/4 tsp'],
  ])('normalises %s', (_name, text, normalized) => {
    expect(normalizeText(text)).toBe(normalized)
  })
})

describe('unflatten', () => {
  it('puts back the breaks of our format on one line', () => {
    const { text, flat } = unflatten(FLATTENED)

    expect(flat).toBe(true)
    expect(text.split('\n')).toEqual(
      expect.arrayContaining([
        'Feast Planner recipe v1',
        'Title: Quick Guacamole',
        'Ingredients:',
        '- 3 ripe avocados',
        'Steps:',
        '1. Mash the avocados in a bowl with a fork.',
      ]),
    )
  })

  it.each([
    ['short text', 'Ingredients: - 2 eggs Steps: 1. Fry them.'],
    ['text on several lines', `a\nb\nc\n${'Ingredients: x '.repeat(20)}`],
  ])('leaves %s as it is', (_name, text) => {
    expect(unflatten(text)).toEqual({ text, flat: false })
  })

  it('splits dashes only when there are 3 of them', () => {
    const two = `${'Toast the bread well. '.repeat(10)}Ingredients: - 2 eggs - 1 slice bread`
    const three = `${two} - butter`

    expect(unflatten(two).text).toContain('- 2 eggs - 1 slice bread')
    expect(unflatten(three).text).toContain('\n- 2 eggs\n- 1 slice bread')
  })
})

describe('rejoinLines', () => {
  it.each([
    [
      'after the start line',
      'Feast Planner recipe v1 Title: Soup',
      ['Feast Planner recipe v1', 'Title: Soup'],
    ],
    [
      'before and after a start line after other text',
      'Copy this whole message into Feast Planner. Feast Planner recipe v1 Title: Soup',
      [
        'Copy this whole message into Feast Planner.',
        'Feast Planner recipe v1',
        'Title: Soup',
      ],
    ],
    [
      'before each later label',
      'Prep time: 15 minutes, Cook time: 30 minutes, Servings: 4',
      ['Prep time: 15 minutes', 'Cook time: 30 minutes', 'Servings: 4'],
    ],
    [
      'before each later label of any kind',
      'Yields: 4 servings Prep Time: 10 minutes Bake time: 30 minutes Ready in: 40 minutes',
      [
        'Yields: 4 servings',
        'Prep Time: 10 minutes',
        'Bake time: 30 minutes',
        'Ready in: 40 minutes',
      ],
    ],
    [
      'after a list title',
      'Ingredients: For the soup:',
      ['Ingredients:', 'For the soup:'],
    ],
    [
      'before a trailing part heading',
      '- salt, to taste For serving:',
      ['- salt, to taste', 'For serving:'],
    ],
    [
      "before a trailing list's title",
      '1/4 cup torn basil Steps: For the sauce:',
      ['1/4 cup torn basil', 'Steps:', 'For the sauce:'],
    ],
    [
      'before a trailing Still missing title',
      'Bake until a toothpick comes out clean. Still missing:',
      ['Bake until a toothpick comes out clean.', 'Still missing:'],
    ],
    [
      'before a trailing end line',
      '5. Ladle into bowls. End of recipe',
      ['5. Ladle into bowls.', 'End of recipe'],
    ],
    [
      'before the prompt’s last line',
      "Let's start. End of Feast Planner instructions",
      ["Let's start.", 'End of Feast Planner instructions'],
    ],
  ])('splits %s', (_name, line, lines) => {
    expect(textsOf(line)).toEqual(lines)
  })

  it.each([
    '- 2 tbsp sugar, for the topping:',
    'Preparation: 10 minutes',
    'Ingredients: 2 eggs',
    'Note: Serve it warm, Servings is up to you',
  ])('keeps %p whole', line => {
    expect(textsOf(line)).toEqual([line])
  })
})

import {
  checkChange,
  findLabels,
  keptNote,
  pickedProblem,
  summaryOf,
  togglePicked,
} from './utils'

const LABELS = [
  { tag: 'main dish', count: 4 },
  { tag: 'main-dish', count: 2 },
  { tag: 'quick', count: 5 },
  { tag: 'soup', count: 1 },
]

describe('components/modals/edit-labels-modal/utils', () => {
  describe('findLabels', () => {
    it.each([
      ['every label with nothing searched for', '  ', [], LABELS],
      [
        'those with the words in them, in any case',
        ' MAIN',
        [],
        [LABELS[0], LABELS[1]],
      ],
      ['the ones ticked as well', 'soup', ['quick'], [LABELS[2], LABELS[3]]],
    ])('finds %s', (_, searched, picked, expected) => {
      expect(findLabels(LABELS, picked, searched)).toEqual(expected)
    })
  })

  it('ticks a label in A to Z order, and unticks it', () => {
    expect(togglePicked(['quick', 'soup'], 'main dish')).toEqual([
      'main dish',
      'quick',
      'soup',
    ])
    expect(togglePicked(['main dish', 'quick'], 'main dish')).toEqual(['quick'])
  })

  it.each([
    [[], 'Pick the labels to change'],
    [
      Array.from({ length: 51 }, (_, index) => `tag ${index}`),
      'Pick up to 50 labels at once',
    ],
    [['quick'], undefined],
  ])('says what’s wrong with picking %j', (picked, problem) => {
    expect(pickedProblem(picked)).toBe(problem)
  })

  describe('checkChange', () => {
    it.each([
      [
        'no label to change them to',
        'change',
        '  ',
        'Enter the label to change them to',
      ],
      [
        'one that’s too long',
        'change',
        'x'.repeat(41),
        'A label is 1 to 40 characters',
      ],
      [
        'one of them',
        'change',
        ' Main-Dish',
        'Change them to a label that isn’t one of them',
      ],
    ] as const)('turns away %s', (_, action, target, problem) => {
      expect(checkChange(['main-dish', 'quick'], action, target)).toEqual({
        problem,
      })
    })

    it('changes them to a label as tags are kept', () => {
      expect(checkChange(['main-dish'], 'change', ' Main Dish ')).toEqual({
        change: { from: ['main-dish'], to: 'main dish' },
      })
    })

    it('removes them, whatever was typed', () => {
      expect(checkChange(['quick'], 'remove', 'main-dish')).toEqual({
        change: { from: ['quick'] },
      })
    })
  })

  it.each([
    [
      { from: ['main dish', 'main-dish'], to: 'dinner' },
      12,
      'Change “main dish” and “main-dish” to “dinner” on 12 recipes.',
    ],
    [
      { from: ['soup'], to: 'soups' },
      1,
      'Change “soup” to “soups” on 1 recipe.',
    ],
    [{ from: ['quick'] }, 5, 'Remove “quick” from 5 recipes.'],
    [
      { from: ['easy', 'fast', 'quick'] },
      2,
      'Remove “easy”, “fast”, and “quick” from 2 recipes.',
    ],
    [
      { from: ['easy', 'quick'] },
      0,
      'No recipes you can edit have “easy” or “quick”.',
    ],
  ])('sums up changing %j on %i recipes', (change, changed, summary) => {
    expect(summaryOf(change, changed)).toBe(summary)
  })

  it.each([
    [0, ''],
    [1, '1 recipe saved from others keeps its labels.'],
    [3, '3 recipes saved from others keep their labels.'],
  ])('says %i recipes keep their labels', (kept, note) => {
    expect(keptNote(kept)).toBe(note)
  })
})

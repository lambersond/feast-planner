import {
  addedMessage,
  edgeScroll,
  gapAt,
  movedMessage,
  rowDropped,
  rowNudged,
  sectionStartedBy,
} from './utils'
import type { RowMove } from './types'

const INGREDIENT = { one: 'ingredient', many: 'ingredients' }
const STEP = { one: 'step', many: 'steps' }

type Step = { text: string; section?: string | null }

// Two steps before any heading, two for the sauce, and one to serve
const STEPS: Step[] = [
  { text: 'a' },
  { text: 'b' },
  { text: 'c', section: 'Sauce' },
  { text: 'd', section: 'Sauce' },
  { text: 'e', section: 'Serve' },
]

// The steps once moved, in order, each as its section and text
function moved(steps: Step[], from: number, move: RowMove | undefined) {
  if (!move) return
  const after = steps.map((step, index) => ({
    ...step,
    section: move.sections.has(index)
      ? move.sections.get(index)
      : step.section || undefined,
  }))
  after.splice(move.to, 0, ...after.splice(from, 1))
  return after.map(({ text, section }) =>
    section ? `${section}: ${text}` : text,
  )
}

describe('components/recipe/recipe-form/fields/utils', () => {
  describe('addedMessage', () => {
    it.each([
      [0, 0, 'No ingredients to add.'],
      [
        0,
        2,
        'No ingredients were added, as a recipe can have up to 3 ingredients.',
      ],
      [1, 0, 'Added 1 ingredient.'],
      [
        2,
        1,
        'Added 2 ingredients. 1 was left out, as a recipe can have up to 3 ingredients.',
      ],
    ])(
      'says what adding %i, leaving out %i, did',
      (added, leftOut, message) => {
        expect(addedMessage(added, leftOut, INGREDIENT, 3)).toBe(message)
      },
    )
  })

  describe('sectionStartedBy', () => {
    const rows: { section?: string }[] = [
      { section: '' },
      { section: 'For the sauce' },
      { section: 'For the sauce' },
      {},
      { section: 'To serve' },
    ]

    it.each([
      [0, undefined],
      [1, 'For the sauce'],
      [2, undefined],
      [3, undefined],
      [4, 'To serve'],
    ])('heads row %i with %s', (index, section) => {
      expect(sectionStartedBy(rows, index)).toBe(section)
    })

    it('heads the first row with its section', () => {
      expect(sectionStartedBy([{ section: 'Prep' }], 0)).toBe('Prep')
    })
  })

  describe('rowNudged', () => {
    it.each([
      [
        'swaps a step with the one above in its section',
        1,
        -1,
        ['b', 'a', 'Sauce: c', 'Sauce: d', 'Serve: e'],
      ],
      [
        'swaps a step with the one below in its section',
        2,
        1,
        ['a', 'b', 'Sauce: d', 'Sauce: c', 'Serve: e'],
      ],
      [
        'moves the first step of a section up out of it, to the end of the one before',
        2,
        -1,
        ['a', 'b', 'c', 'Sauce: d', 'Serve: e'],
      ],
      [
        'moves the last step of a section down into the next, as its first',
        3,
        1,
        ['a', 'b', 'Sauce: c', 'Serve: d', 'Serve: e'],
      ],
      [
        'moves a step past a heading from before any',
        1,
        1,
        ['a', 'Sauce: b', 'Sauce: c', 'Sauce: d', 'Serve: e'],
      ],
      [
        'takes a heading away with the only step under it',
        4,
        -1,
        ['a', 'b', 'Sauce: c', 'Sauce: d', 'Sauce: e'],
      ],
    ])('%s', (_, from, by, after) => {
      expect(moved(STEPS, from, rowNudged(STEPS, from, by as -1 | 1))).toEqual(
        after,
      )
    })

    it.each([
      [0, -1],
      [4, 1],
    ])('moves step %i no further than the end', (from, by) => {
      expect(rowNudged(STEPS, from, by as -1 | 1)).toBeUndefined()
    })

    it('puts a step without a section in the one it’s shown in, so its heading stays on top', () => {
      const steps = [
        { text: 'a', section: 'Sauce' },
        { text: 'b' },
        { text: 'c', section: 'Serve' },
      ]

      expect(moved(steps, 0, rowNudged(steps, 0, 1))).toEqual([
        'Sauce: b',
        'Sauce: a',
        'Serve: c',
      ])
    })
  })

  describe('rowDropped', () => {
    it.each([
      [
        'in the section of the step above where it lands',
        0,
        3,
        ['b', 'Sauce: c', 'Sauce: a', 'Sauce: d', 'Serve: e'],
      ],
      [
        'before a heading, in the section above it',
        3,
        2,
        ['a', 'b', 'd', 'Sauce: c', 'Serve: e'],
      ],
      [
        'last, in the last step’s section',
        0,
        5,
        ['b', 'Sauce: c', 'Sauce: d', 'Serve: e', 'Serve: a'],
      ],
      [
        'first, in the section of the step below',
        4,
        0,
        ['e', 'a', 'b', 'Sauce: c', 'Sauce: d'],
      ],
    ])('drops a step %s', (_, from, gap, after) => {
      expect(moved(STEPS, from, rowDropped(STEPS, from, gap))).toEqual(after)
    })

    it('drops a step first into the section of the one below', () => {
      const steps = [
        { text: 'a', section: 'Prep' },
        { text: 'b', section: 'Cook' },
      ]

      expect(moved(steps, 1, rowDropped(steps, 1, 0))).toEqual([
        'Prep: b',
        'Prep: a',
      ])
    })

    it.each([2, 3])(
      'changes nothing dropped in gap %i, where it started',
      gap => {
        expect(rowDropped(STEPS, 2, gap)).toBeUndefined()
      },
    )
  })

  describe('movedMessage', () => {
    it.each([
      [2, { to: 1 }, 'Step 3 moved to step 2.'],
      [
        1,
        { to: 1, was: undefined, section: 'Sauce' },
        'Step 2 moved into Sauce.',
      ],
      [
        2,
        { to: 2, was: 'Sauce', section: undefined },
        'Step 3 moved out of Sauce.',
      ],
    ])('says where step %i went', (from, move, message) => {
      expect(movedMessage(STEP, from, { sections: new Map(), ...move })).toBe(
        message,
      )
    })
  })

  describe('gapAt', () => {
    // Rows 100 pixels tall
    const middles = [50, 150, 250, 350]

    it.each([
      [0, 160, 2],
      [2, 140, 1],
      [2, 10, 0],
      [2, 400, 4],
      [0, 120, undefined],
      [2, 240, undefined],
    ])('drops row %i dragged to %i in gap %s', (from, y, gap) => {
      expect(gapAt(middles, from, y)).toBe(gap)
    })
  })

  describe('edgeScroll', () => {
    const view = { top: 100, bottom: 500 }

    it.each([
      [300, 0],
      [124, -8],
      [100, -16],
      [40, -16],
      [476, 8],
      [520, 16],
    ])('at %i, scrolls by %i', (y, by) => {
      expect(edgeScroll(view, y)).toBe(by)
    })
  })
})

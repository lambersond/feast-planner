import {
  addedMessage,
  addState,
  hasRoomForSwap,
  edgeScroll,
  gapAt,
  headingRemoved,
  headingRemovedMessage,
  ideasHeading,
  keyedLines,
  movedMessage,
  removedMessage,
  rowDropped,
  rowNudged,
  sameAsSaved,
  sectionAdded,
  sectionKeysOf,
  sectionName,
  sectionRenamed,
  sectionsMoved,
  sectionStarted,
  sectionStartedBy,
  sectionsTidied,
  withSectionKeys,
} from './utils'
import type { RowMove, RowSection, SectionChanges } from './types'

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

// Two rows before any heading, a section for the sauce, a neighbouring one
// given the same name, and one to serve
const KEYED: RowSection[] = [
  {},
  {},
  { section: 'Sauce', sectionKey: 's1' },
  { section: 'Sauce', sectionKey: 's1' },
  { section: 'Sauce', sectionKey: 's2' },
  { section: 'Serve', sectionKey: 's3' },
]

// A row's section as its key and name, or "-" for none
const keyed = ({ section, sectionKey }: RowSection) =>
  sectionKey ? `${sectionKey}:${section}` : '-'

// Each row's section once the changes are made
const changed = (rows: RowSection[], changes: SectionChanges) =>
  rows.map((row, index) => keyed(changes.get(index) ?? row))

// Lines read from text, in these sections, or none for those without one
const lines = (...sections: (string | undefined)[]) =>
  sections.map((section, i) => ({ text: `line ${i + 1}`, section }))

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

  describe('withSectionKeys', () => {
    it('keys each section a recipe has, by name, leaving a row without one as it is', () => {
      const rows = [
        { text: 'a' },
        { text: 'b', section: 'Sauce' },
        { text: 'c', section: 'Sauce' },
        { text: 'd' },
        { text: 'e', section: 'Sauce' },
        { text: 'f', section: 'Serve' },
        { text: 'g', section: 'Sauce' },
      ]

      expect(withSectionKeys(rows)).toEqual([
        { text: 'a' },
        { text: 'b', section: 'Sauce', sectionKey: 's1' },
        { text: 'c', section: 'Sauce', sectionKey: 's1' },
        { text: 'd' },
        { text: 'e', section: 'Sauce', sectionKey: 's2' },
        { text: 'f', section: 'Serve', sectionKey: 's3' },
        { text: 'g', section: 'Sauce', sectionKey: 's4' },
      ])
    })
  })

  describe('headings by key', () => {
    it('heads each section, telling apart neighbours with the same name', () => {
      const keys = sectionKeysOf(KEYED)

      expect(KEYED.map((_, index) => sectionStartedBy(keys, index))).toEqual([
        undefined,
        undefined,
        's1',
        undefined,
        's2',
        's3',
      ])
    })

    it('moves a row past a heading into a neighbour with the same name, keeping the two apart', () => {
      const move = rowNudged(sectionKeysOf(KEYED), 3, 1)

      expect(move?.to).toBe(3)
      expect(changed(KEYED, sectionsMoved(KEYED, move!))).toEqual([
        '-',
        '-',
        's1:Sauce',
        's2:Sauce',
        's2:Sauce',
        's3:Serve',
      ])
    })
  })

  describe('sectionStarted', () => {
    it.each([
      [
        'a row before any heading, with the rest of them',
        0,
        ['s4:', 's4:', 's1:Sauce', 's1:Sauce', 's2:Sauce', 's3:Serve'],
      ],
      [
        'the last row before any heading, on its own',
        1,
        ['-', 's4:', 's1:Sauce', 's1:Sauce', 's2:Sauce', 's3:Serve'],
      ],
      [
        'a row in a section, with the rest of it, but not the next',
        3,
        ['-', '-', 's1:Sauce', 's4:', 's2:Sauce', 's3:Serve'],
      ],
    ])('starts a section without a name yet at %s', (_, index, after) => {
      expect(changed(KEYED, sectionStarted(KEYED, index))).toEqual(after)
    })
  })

  it('names a section’s other rows as its heading is typed, but not a neighbour’s with the same name', () => {
    expect(changed(KEYED, sectionRenamed(KEYED, 2, 'Gravy'))).toEqual([
      '-',
      '-',
      // The heading's own field sets its row's
      's1:Sauce',
      's1:Gravy',
      's2:Sauce',
      's3:Serve',
    ])
  })

  describe('headingRemoved', () => {
    it.each([
      [
        'into the section above',
        4,
        ['-', '-', 's1:Sauce', 's1:Sauce', 's1:Sauce', 's3:Serve'],
      ],
      [
        'out of any section, when none is above',
        2,
        ['-', '-', '-', '-', 's2:Sauce', 's3:Serve'],
      ],
    ])('puts the heading’s rows %s', (_, index, after) => {
      expect(changed(KEYED, headingRemoved(KEYED, index))).toEqual(after)
    })
  })

  it('adds a section with a key no row has, without a name yet', () => {
    expect(sectionAdded(KEYED)).toEqual({ section: '', sectionKey: 's4' })
    expect(sectionAdded([])).toEqual({ section: '', sectionKey: 's1' })
  })

  it.each([
    ['s1', 'Sauce'],
    ['s4', 'a section without a name'],
    [undefined, undefined],
  ])('names section %s in a status as %s', (sectionKey, name) => {
    const rows = [...KEYED, { section: ' ', sectionKey: 's4' }]

    expect(sectionName(rows, sectionKey)).toBe(name)
  })

  describe('keyedLines', () => {
    it.each([
      [
        'in the section of the row they’re added from, until a heading',
        lines('Sauce', 'Sauce', 'Topping'),
        KEYED[2],
        ['s1:Sauce', 's1:Sauce', 's4:Topping'],
      ],
      [
        'in no section from a row in none, a heading starting a new one',
        lines(undefined, 'Sauce', 'Serve'),
        KEYED[0],
        ['-', 's4:Sauce', 's5:Serve'],
      ],
      [
        'in a section without a name yet, from a row in one',
        lines(''),
        { section: '', sectionKey: 's9' },
        ['s9:'],
      ],
    ])('keys lines read from text %s', (_, read, from, sections) => {
      expect(keyedLines(read, from, KEYED).map(row => keyed(row))).toEqual(
        sections,
      )
    })
  })

  describe('sectionsTidied', () => {
    it('gives a section that rows added split in two a key for its second part', () => {
      const rows = [
        { section: 'Sauce', sectionKey: 's1' },
        { section: 'Topping', sectionKey: 's2' },
        { section: 'Sauce', sectionKey: 's1' },
      ]

      expect(changed(rows, sectionsTidied(rows))).toEqual([
        's1:Sauce',
        's2:Topping',
        's3:Sauce',
      ])
    })

    it('leaves rows without a section without one, under a heading added above them', () => {
      const rows = [{}, { section: 'Sauce', sectionKey: 's1' }, {}, {}]

      expect(sectionsTidied(rows).size).toBe(0)
    })

    it('changes nothing when the sections are already right', () => {
      expect(sectionsTidied(KEYED).size).toBe(0)
    })
  })

  it.each([
    ['Sauce', 'Heading removed; its steps joined Sauce.'],
    [undefined, 'Heading removed; its steps are in no section.'],
  ])('says the heading’s steps joined %s', (joined, message) => {
    expect(headingRemovedMessage(STEP, joined)).toBe(message)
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

  describe('removedMessage', () => {
    it.each([
      ['an ingredient by its name', INGREDIENT, ' salt ', 'Removed salt.'],
      ['an ingredient without one', INGREDIENT, ' ', 'Ingredient 3 removed.'],
      ['a step', STEP, undefined, 'Step 3 removed.'],
    ])('says it removed %s', (_, noun, name, message) => {
      expect(removedMessage(noun, 2, name)).toBe(message)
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

  describe('sameAsSaved', () => {
    const saved = { quantity: '1 lb', name: 'ground beef' }

    it.each([
      ['the same', { quantity: '1 lb', name: 'ground beef' }, saved, true],
      [
        'spaces only',
        { quantity: ' 1 lb', name: 'ground beef  ' },
        saved,
        true,
      ],
      [
        'amount changed',
        { quantity: '2 lb', name: 'ground beef' },
        saved,
        false,
      ],
      ['name changed', { quantity: '1 lb', name: 'ground pork' }, saved, false],
      ['no saved row', { quantity: '', name: '' }, undefined, false],
    ])('%s: %s', (_, row, line, same) => {
      expect(sameAsSaved(row, line)).toBe(same)
    })
  })

  describe('addState', () => {
    it.each([
      ['ground chicken', [], 'add'],
      ['Ground chicken', ['lentils', ' ground chicken'], 'added'],
      ['Ground chicken', ['a', 'b', 'ground chicken'], 'added'],
      ['Lentils', ['a', 'b', 'c'], 'full'],
    ])('%s with swaps %j is %s', (use, swaps, state) => {
      expect(addState(use, swaps)).toBe(state)
    })
  })

  describe('hasRoomForSwap', () => {
    it.each([
      [[], true],
      [['ground turkey', ''], true],
      [['ground turkey', 'lentils', ''], false],
    ])('with swaps %j is %s', (swaps, room) => {
      expect(hasRoomForSwap(swaps)).toBe(room)
    })
  })

  describe('ideasHeading', () => {
    it.each([
      ['Ground beef', 0, 'Swap ideas for ground beef'],
      ['BBQ sauce ', 1, 'Swap ideas for BBQ sauce'],
      ['  ', 2, 'Swap ideas for ingredient 3'],
    ])('%j at %i is %s', (name, index, heading) => {
      expect(ideasHeading(name, index)).toBe(heading)
    })
  })
})

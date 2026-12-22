import {
  atScreenEdge,
  directionOf,
  followOffset,
  sideOf,
  tabAfterSwipe,
  velocityOf,
} from './tab-swipe'

const TABS = ['ingredients', 'steps']

// A swipe that ended `dx` across, slowly and level, on a phone's panel
const ended = (dx: number, rest: { dy?: number; velocity?: number } = {}) => ({
  dx,
  dy: 0,
  velocity: 0,
  width: 390,
  ...rest,
})

describe('utils/tab-swipe', () => {
  it.each([
    [0, 0, undefined],
    // Not far enough to tell
    [6, -6, undefined],
    [10, 0, 'sideways'],
    [-12, 5, 'sideways'],
    [3, 10, 'vertical'],
    [-4, -12, 'vertical'],
    // A slant halfway is a scroll
    [8, 8, 'vertical'],
  ])('takes a touch %d across and %d down for %s', (dx, dy, direction) => {
    expect(directionOf(dx, dy)).toBe(direction)
  })

  it.each([
    [0, true],
    [23, true],
    [24, false],
    [195, false],
    [366, false],
    [367, true],
  ])('takes a touch at %d on a 390px screen for the edge: %s', (x, edge) => {
    expect(atScreenEdge(x, 390)).toBe(edge)
  })

  it.each([
    ['ingredients', -100, false, -100],
    ['steps', 100, false, 100],
    // Past the ends it holds back
    ['ingredients', 100, false, 30],
    ['steps', -100, false, -30],
    // Or stays still there, when it's to
    ['ingredients', -100, true, -100],
    ['ingredients', 100, true, 0],
    ['steps', -100, true, 0],
  ])(
    'moves %s a finger %d across, still at the ends: %s, by %d',
    (current, dx, stillAtEnds, offset) => {
      expect(followOffset(TABS, current, dx, stillAtEnds)).toBeCloseTo(offset)
    },
  )

  it.each([
    ['steps', 'ingredients', 'before'],
    ['ingredients', 'steps', 'after'],
    ['ingredients', 'ingredients', undefined],
    // Only the tabs next to it
    ['ingredients', 'notes', undefined],
  ])('shows beside %s %s on the side %s', (current, tab, side) => {
    expect(sideOf([...TABS, 'notes'], current, tab)).toBe(side)
  })

  it.each([
    ['nothing', [], 0],
    ['a finger that hasn’t moved', [{ x: 50, t: 0 }], 0],
    [
      'the way a finger went',
      [
        { x: 0, t: 0 },
        { x: -50, t: 100 },
      ],
      -0.5,
    ],
    [
      'only the last moment',
      [
        { x: 0, t: 0 },
        { x: 100, t: 200 },
        { x: 150, t: 250 },
      ],
      1,
    ],
    [
      'a finger that stopped before it let go',
      [
        { x: 0, t: 0 },
        { x: 100, t: 50 },
        { x: 100, t: 400 },
      ],
      0,
    ],
  ])('reads the speed of %s', (_, samples, velocity) => {
    expect(velocityOf(samples)).toBe(velocity)
  })

  it.each([
    ['far enough left', 'ingredients', ended(-60), 'steps'],
    ['far enough right', 'steps', ended(70), 'ingredients'],
    ['not far enough', 'ingredients', ended(-59), undefined],
    // A fifth of a narrow panel is enough
    [
      'a fifth of the way',
      'ingredients',
      { ...ended(-45), width: 200 },
      'steps',
    ],
    ['a flick', 'ingredients', ended(-20, { velocity: -0.6 }), 'steps'],
    ['a flick back', 'ingredients', ended(-90, { velocity: 0.6 }), undefined],
    ['ending mostly down', 'ingredients', ended(-90, { dy: 90 }), undefined],
    ['past the start', 'ingredients', ended(90), undefined],
    ['past the end', 'steps', ended(-90, { velocity: -1 }), undefined],
  ])('leads from a swipe %s on %s to %s', (_, current, end, next) => {
    expect(tabAfterSwipe(TABS, current, end)).toBe(next)
  })
})

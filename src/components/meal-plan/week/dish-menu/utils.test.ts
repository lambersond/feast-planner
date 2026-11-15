import { menuItemAfter, movedAway, opensMenu, opensOnHold } from './utils'

describe('components/meal-plan/week/dish-menu/utils', () => {
  it.each([
    ['touch', true],
    ['pen', true],
    // A mouse holds to select or drag; it right-clicks for the menu
    ['mouse', false],
    ['', false],
  ])('opens on a hold with a %s pointer: %s', (pointerType, opens) => {
    expect(opensOnHold(pointerType)).toBe(opens)
  })

  it.each([
    ['held still', { x: 100, y: 200 }, false],
    ['drifting a little', { x: 106, y: 208 }, false],
    ['right at the edge', { x: 110, y: 200 }, false],
    ['scrolling down', { x: 100, y: 211 }, true],
    ['sliding sideways', { x: 89, y: 200 }, true],
  ])('lets go once moved too far: %s', (_, now, gone) => {
    expect(movedAway({ x: 100, y: 200 }, now)).toBe(gone)
  })

  it.each([
    ['the menu key', 'ContextMenu', false, true],
    ['Shift+F10', 'F10', true, true],
    ['F10 alone', 'F10', false, false],
    ['Enter', 'Enter', false, false],
    ['Shift+Enter', 'Enter', true, false],
  ])('opens the menu with %s: %s', (_, key, shiftKey, opens) => {
    expect(opensMenu({ key, shiftKey })).toBe(opens)
  })

  it.each([
    ['ArrowDown', 0, 1],
    ['ArrowDown', 1, 0],
    ['ArrowUp', 1, 0],
    ['ArrowUp', 0, 1],
    // Focus on neither, as on the menu itself
    ['ArrowDown', -1, 0],
    ['Home', 1, 0],
    ['End', 0, 1],
    ['Tab', 0, undefined],
  ])('moves %s from item %s to %s of two', (key, index, next) => {
    expect(menuItemAfter(key, index, 2)).toBe(next)
  })
})

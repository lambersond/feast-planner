import { tabForKey } from './tab-keys'

const TABS = ['ingredients', 'steps', 'notes']

describe('components/recipe/recipe-details/tab-keys', () => {
  it.each([
    ['ArrowRight', 'ingredients', 'steps'],
    ['ArrowRight', 'notes', 'ingredients'],
    ['ArrowLeft', 'steps', 'ingredients'],
    ['ArrowLeft', 'ingredients', 'notes'],
    ['Home', 'notes', 'ingredients'],
    ['End', 'ingredients', 'notes'],
  ])('moves %s from %s to %s', (key, current, next) => {
    expect(tabForKey(TABS, current, key)).toBe(next)
  })

  it.each(['Enter', 'a', 'constructor'])('stays put for %s', key => {
    expect(tabForKey(TABS, 'steps', key)).toBeUndefined()
  })
})

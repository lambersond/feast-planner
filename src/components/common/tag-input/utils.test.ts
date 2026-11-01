import { matchingSuggestions, nextIndex, previousIndex } from './utils'

describe('components/common/tag-input/utils', () => {
  it('suggests at most eight tags', () => {
    const suggestions = Array.from({ length: 10 }, (_, i) => `soup ${i}`)

    expect(matchingSuggestions(suggestions, ['soup 0'], 'soup')).toEqual(
      suggestions.slice(1, 9),
    )
  })

  it.each([
    ['nothing', -1, 0, 2],
    ['a middle one', 1, 2, 0],
    ['the last one', 2, 0, 1],
  ])('moves from %s, wrapping around', (_, index, next, previous) => {
    expect(nextIndex(index, 3)).toBe(next)
    expect(previousIndex(index, 3)).toBe(previous)
  })
})

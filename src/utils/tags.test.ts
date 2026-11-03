import { normalizeTag, relabel } from './tags'

describe('utils/tags', () => {
  it('normalizes a tag as recipes keep it', () => {
    expect(normalizeTag('  Main Dish ')).toBe('main dish')
  })

  describe('relabel', () => {
    it.each<[string, string[], string[], string | undefined, string[]]>([
      [
        'changes a tag where it was',
        ['quick', 'main-dish', 'soup'],
        ['main-dish'],
        'dinner',
        ['quick', 'dinner', 'soup'],
      ],
      [
        'normalizes the tag it changes to',
        ['main-dish'],
        ['main-dish'],
        '  Dinner ',
        ['dinner'],
      ],
      [
        'merges into a tag the recipe has, once, where the first of them was',
        ['main-dish', 'quick', 'main dish'],
        ['main-dish'],
        'main dish',
        ['main dish', 'quick'],
      ],
      [
        'merges into a tag the recipe has later on, where it first was',
        ['quick', 'main dish', 'main-dish'],
        ['main-dish'],
        'main dish',
        ['quick', 'main dish'],
      ],
      [
        'changes several tags to one, once',
        ['supper', 'quick', 'evening meal'],
        ['supper', 'evening meal'],
        'dinner',
        ['dinner', 'quick'],
      ],
      [
        'takes a tag off when there’s nothing to change it to',
        ['quick', 'soup', 'easy'],
        ['quick', 'easy'],
        undefined,
        ['soup'],
      ],
      [
        'takes off every tag when they’re all changing',
        ['quick'],
        ['quick'],
        undefined,
        [],
      ],
    ])('%s', (_, tags, from, to, expected) => {
      expect(relabel(tags, from, to)).toEqual(expected)
    })

    it('leaves the tags as they were when the recipe has none of them', () => {
      const tags = ['soup', 'quick']

      expect(relabel(tags, ['dinner'], 'supper')).toBe(tags)
    })
  })
})

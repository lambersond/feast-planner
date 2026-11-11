import { addTags, normalizeTag, relabel } from './tags'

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

  describe('addTags', () => {
    // 19 tags, one short of a recipe's 20
    const NINETEEN = Array.from({ length: 19 }, (_, index) => `tag ${index}`)

    it.each<[string, string[], string[], string[]]>([
      [
        'adds each after the tags, in the order given',
        ['soup'],
        ['quick', 'weeknight'],
        ['soup', 'quick', 'weeknight'],
      ],
      [
        'normalizes them as tags are',
        ['soup'],
        ['  Quick ', 'WEEKNIGHT'],
        ['soup', 'quick', 'weeknight'],
      ],
      [
        'leaves out those the recipe has, and blanks',
        ['soup', 'quick'],
        ['Quick', ' ', 'weeknight'],
        ['soup', 'quick', 'weeknight'],
      ],
      [
        'adds one given twice once',
        [],
        ['quick', 'Quick ', 'quick'],
        ['quick'],
      ],
      [
        'adds what fits up to 20, in the order given',
        NINETEEN,
        ['quick', 'weeknight'],
        [...NINETEEN, 'quick'],
      ],
      [
        'counts only new tags against the limit',
        NINETEEN,
        ['tag 0', 'weeknight'],
        [...NINETEEN, 'weeknight'],
      ],
    ])('%s', (_, tags, added, expected) => {
      expect(addTags(tags, added)).toEqual(expected)
    })

    it.each([
      ['it has them all', ['soup', 'quick'], ['quick', 'soup']],
      ['it has 20 already', [...NINETEEN, 'soup'], ['quick']],
    ])('leaves the tags as they were when %s', (_, tags, added) => {
      expect(addTags(tags, added)).toBe(tags)
    })

    it('keeps every tag a recipe has, even past the limit', () => {
      const tags = ['soup', 'quick', 'easy']

      expect(addTags(tags, ['dinner'], 2)).toBe(tags)
    })

    it('adds as many as asked with no limit', () => {
      expect(addTags(NINETEEN, ['quick', 'weeknight'], Infinity)).toEqual([
        ...NINETEEN,
        'quick',
        'weeknight',
      ])
    })
  })
})

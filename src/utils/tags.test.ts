import { addingTags, addTags, normalizeTag, relabel } from './tags'

// How many recipes adding tags changes, finds with them already, finds too
// full to take them all, and of those, finds with no room for any
const counts = (
  changed: number,
  unchanged: number,
  full: number,
  noRoom: number,
) => ({ changed, unchanged, full, noRoom })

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

  describe('addingTags', () => {
    const TWENTY = Array.from({ length: 20 }, (_, index) => `tag ${index}`)
    const NINETEEN = TWENTY.slice(0, 19)

    it.each<
      [
        string,
        string[],
        string[],
        string[] | undefined,
        ReturnType<typeof counts>,
      ]
    >([
      [
        'takes those it lacks',
        ['soup', 'quick'],
        ['quick', 'weeknight'],
        ['soup', 'quick', 'weeknight'],
        counts(1, 0, 0, 0),
      ],
      [
        'has them all',
        ['soup', 'quick'],
        ['quick'],
        undefined,
        counts(0, 1, 0, 0),
      ],
      [
        'has them all among 20',
        TWENTY,
        ['tag 0', 'tag 1'],
        undefined,
        counts(0, 1, 0, 0),
      ],
      [
        'lacks one, with 20 already',
        TWENTY,
        ['tag 0', 'quick'],
        undefined,
        counts(0, 0, 1, 1),
      ],
      [
        'lacks two, with 19',
        NINETEEN,
        ['quick', 'weeknight'],
        [...NINETEEN, 'quick'],
        counts(1, 0, 1, 0),
      ],
      [
        'lacks one, with more than 20',
        [...TWENTY, 'extra'],
        ['quick'],
        undefined,
        counts(0, 0, 1, 1),
      ],
    ])('counts a recipe that %s', (_, tags, added, changed, expected) => {
      expect(addingTags([{ id: 7, tags }], added)).toEqual({
        changes: changed ? [{ id: 7, tags: changed }] : [],
        counts: expected,
      })
    })

    it('counts every recipe, changing only those that take any', () => {
      expect(
        addingTags(
          [
            { id: 1, tags: ['soup'] },
            { id: 2, tags: ['quick'] },
            { id: 3, tags: TWENTY },
          ],
          ['quick'],
        ),
      ).toEqual({
        changes: [{ id: 1, tags: ['soup', 'quick'] }],
        counts: counts(1, 1, 1, 1),
      })
    })
  })
})

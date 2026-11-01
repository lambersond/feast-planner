import {
  filterOptions,
  getInitialChoice,
  getMultiSelectionText,
  toggleOption,
} from './utils'

const options = [
  { id: '1', label: 'Soup', searchText: 'Tomato Soup' },
  { id: '2', label: 'Salad', searchText: 'Green Salad' },
  { id: '3', label: 'Bread' },
]

describe('components/common/dropdown/utils', () => {
  describe('getInitialChoice', () => {
    it.each([
      [
        'nothing with defaultEmpty',
        options,
        { defaultEmpty: true, defaultSelectedId: '2' },
        { id: 'default-empty', label: 'Pick one' },
      ],
      [
        'the default option',
        options,
        { defaultEmpty: false, defaultSelectedId: '2' },
        options[1],
      ],
      [
        'the first option when the default is missing',
        options,
        { defaultEmpty: false, defaultSelectedId: '9' },
        options[0],
      ],
      [
        'a stand-in without options',
        [],
        { defaultEmpty: false },
        { id: 'default-empty', label: 'No Options Available' },
      ],
    ])('starts on %s', (_, list, settings, expected) => {
      expect(
        getInitialChoice(list, { ...settings, placeholder: 'Pick one' }),
      ).toEqual(expected)
    })
  })

  it('filters by search text in any case, leaving options without it out', () => {
    expect(filterOptions(options, 'SOUP')).toEqual([options[0]])
    expect(filterOptions(options, 'bread')).toEqual([])
    expect(filterOptions(options, '')).toBe(options)
  })

  it('takes a chosen option out, or adds one that was not chosen', () => {
    expect(toggleOption([options[0], options[1]], options[0])).toEqual([
      options[1],
    ])
    expect(toggleOption([options[1]], options[2])).toEqual([
      options[1],
      options[2],
    ])
  })

  it.each([
    ['nothing', [], 'Pick one'],
    ['one option', [options[1]], 'Salad'],
    ['several options', options, '3 selected'],
  ])('says when %s is chosen', (_, selected, expected) => {
    expect(getMultiSelectionText(selected, 'Pick one')).toBe(expected)
  })
})

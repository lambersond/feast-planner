import { listOf } from './list-of'

describe('utils/list-of', () => {
  it.each<[string[], Intl.ListFormatType | undefined, string]>([
    [['Soup'], undefined, 'Soup'],
    [['Soup', 'Bread'], undefined, 'Soup and Bread'],
    [['Soup', 'Salad', 'Bread'], undefined, 'Soup, Salad, and Bread'],
    [['soup', 'stew'], 'disjunction', 'soup or stew'],
  ])('lists %j, as a %s, as "%s"', (words, type, list) => {
    expect(listOf(words, type)).toBe(list)
  })
})

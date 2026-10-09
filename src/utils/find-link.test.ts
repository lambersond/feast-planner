import { findLink } from './find-link'

describe('utils/find-link', () => {
  it('keeps a plain link', () => {
    expect(findLink('  https://soup.example.com/tomato  ')).toBe(
      'https://soup.example.com/tomato',
    )
  })

  it('finds the link in a share message', () => {
    expect(
      findLink('Check out this Pin! https://pin.it/3xAmPle and more'),
    ).toBe('https://pin.it/3xAmPle')
  })

  it('drops punctuation from the end of a sentence', () => {
    expect(findLink('Try this: https://soup.example.com/tomato!')).toBe(
      'https://soup.example.com/tomato',
    )
  })

  it('keeps parentheses that are part of the link', () => {
    expect(findLink('Read https://en.wikipedia.org/wiki/Pho_(soup).')).toBe(
      'https://en.wikipedia.org/wiki/Pho_(soup)',
    )
    expect(findLink('(see https://soup.example.com/tomato)')).toBe(
      'https://soup.example.com/tomato',
    )
  })

  it('adds https:// to a link without it', () => {
    expect(findLink('www.soup.example.com/tomato?x=1')).toBe(
      'https://www.soup.example.com/tomato?x=1',
    )
  })

  it('ignores text without a link', () => {
    expect(findLink('tomato soup')).toBeUndefined()
    expect(findLink('')).toBeUndefined()
    expect(findLink('ftp://soup.example.com/tomato')).toBeUndefined()
  })
})

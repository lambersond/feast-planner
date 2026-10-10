/** @jest-environment node */
import { urlKey } from './url-key'

describe('server/recipe-import/url-key', () => {
  it.each([
    'https://www.soup.example.com/tomato/',
    'https://soup.example.com/tomato',
    'https://SOUP.example.com/tomato#recipe',
    'https://soup.example.com/tomato?utm_source=pin&fbclid=abc',
  ])('writes links to the same page the same way (%s)', link => {
    expect(urlKey(link)).toBe('https://soup.example.com/tomato')
  })

  it('keeps the parts of the query that pick the page, in order', () => {
    expect(urlKey('https://soup.example.com/r?id=7&utm_medium=x&b=2')).toBe(
      'https://soup.example.com/r?b=2&id=7',
    )
  })

  it('keeps ports and the home page', () => {
    expect(urlKey('http://localhost:3000/')).toBe('https://localhost:3000/')
  })

  it.each(['not a link', 'ftp://soup.example.com/tomato'])(
    'ignores what isn’t a web page (%s)',
    link => {
      expect(urlKey(link)).toBeUndefined()
    },
  )
})

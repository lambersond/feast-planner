/** @jest-environment node */
import { urlKey } from './url-key'

describe('server/recipe-import/url-key', () => {
  it.each([
    'https://www.soup.example.com/tomato/',
    'https://soup.example.com/tomato',
    'https://SOUP.example.com/tomato#recipe',
    'https://soup.example.com/tomato?utm_source=pin&fbclid=abc',
    // Its mobile and AMP versions
    'https://m.soup.example.com/tomato',
    'https://amp.soup.example.com/tomato',
    'https://soup.example.com/tomato/amp/',
    'https://soup.example.com/tomato?amp',
    'https://soup.example.com/tomato?amp=1',
    'https://soup.example.com/tomato?outputType=amp',
  ])('writes links to the same page the same way (%s)', link => {
    expect(urlKey(link)).toBe('https://soup.example.com/tomato')
  })

  it.each([
    '_branch_match_id',
    '_ga',
    '_gl',
    'epik',
    'fb_action_ids',
    'fb_action_types',
    'fb_ref',
    'fb_source',
    'li_fat_id',
    'oly_anon_id',
    'oly_enc_id',
    'rb_clickid',
    'ref_src',
    'ref_url',
    's_cid',
    'sc_cid',
    'ttclid',
    'twclid',
    'vero_id',
  ])('leaves out the %s that tracks a click', name => {
    expect(urlKey(`https://soup.example.com/tomato?${name}=x1`)).toBe(
      'https://soup.example.com/tomato',
    )
  })

  it('keeps the parts of the query that pick the page, in order', () => {
    expect(urlKey('https://soup.example.com/r?id=7&utm_medium=x&b=2')).toBe(
      'https://soup.example.com/r?b=2&id=7',
    )
  })

  it('keeps short names some sites pick a page by, and other uses of amp', () => {
    expect(
      urlKey('https://soup.example.com/r?s=chili&ref=home&cid=4&amp=0'),
    ).toBe('https://soup.example.com/r?amp=0&cid=4&ref=home&s=chili')
  })

  it.each([
    ['https://amp.dev/about', 'https://amp.dev/about'],
    ['https://m.example/r', 'https://m.example/r'],
    ['https://soup.example.com/camp', 'https://soup.example.com/camp'],
  ])(
    'keeps what only looks like an AMP or mobile version (%s)',
    (link, key) => {
      expect(urlKey(link)).toBe(key)
    },
  )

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

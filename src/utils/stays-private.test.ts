import { isSiteLink, privateReason } from './stays-private'

describe('utils/stays-private', () => {
  it.each([
    ['a link to a page', 'https://soup.example.com/tomato', true],
    ['a plain http link', 'http://192.0.2.1/tomato-soup', true],
    [
      'a link in capitals, with space around it',
      ' HTTPS://soup.example.com ',
      true,
    ],
    ['no link', '', false],
    [
      'a link to something other than a page',
      'ftp://files.example.com/a',
      false,
    ],
    ['words that aren’t a link', 'Grandma’s cookbook', false],
  ])('says whether %s is to a site', (_, url, expected) => {
    expect(isSiteLink(url)).toBe(expected)
  })

  it.each([
    [
      'marked imported, even once its link is cleared',
      { imported: true, sourceUrl: '' },
      'imported',
    ],
    [
      'being saved with a link to a site',
      { sourceUrl: 'https://soup.example.com/tomato' },
      'imported',
    ],
    ['shared with the person', { sharedBy: 'Sam', sourceUrl: '' }, 'shared'],
    [
      'shared with the person, which a site’s recipe was imported from',
      { sharedBy: 'Sam', imported: true },
      'shared',
    ],
    [
      'written by hand',
      { imported: false, sourceUrl: '', sharedBy: '' },
      undefined,
    ],
    ['read from photos, with no link', {}, undefined],
  ])('says whether a recipe %s can’t be public', (_, recipe, expected) => {
    expect(privateReason(recipe)).toBe(expected)
  })
})

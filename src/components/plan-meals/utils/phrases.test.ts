import { filtersPhrase, matchSummary, ranOutPhrase } from './phrases'
import type { PantryFilter } from '../types'

// The lines for tags alone, and for no filter, are pinned by the page's test
describe('components/plan-meals/utils/phrases', () => {
  it.each<[string, number, boolean, PantryFilter, string]>([
    [
      'none use the pantry',
      0,
      false,
      'some-at-home',
      'None of your recipes use what’s in your pantry yet',
    ],
    [
      'none use the pantry and miss up to 3 things',
      0,
      false,
      'few-missing',
      'None of your recipes use what’s in your pantry yet',
    ],
    [
      'none have everything at home',
      0,
      false,
      'all-at-home',
      'None of your recipes have everything at home',
    ],
    [
      'none match the tags and the pantry',
      0,
      true,
      'some-at-home',
      'No recipes match these filters',
    ],
    // Never "Picking from all", with a pantry choice and no tags
    ['all match the pantry', 4, false, 'some-at-home', '4 of 4 recipes match'],
    [
      'one matches the pantry',
      1,
      false,
      'all-at-home',
      '1 of 4 recipes matches',
    ],
  ])('says how many match when %s', (_case, matches, tagged, pantry, said) => {
    expect(matchSummary(matches, 4, { tagged, pantry })).toBe(said)
  })

  it.each<[PantryFilter, string[], string]>([
    [
      'all-at-home',
      ['soup'],
      'Everything at home, tagged soup, skipping summer',
    ],
    [
      'few-missing',
      [],
      'Missing up to 3 things from your pantry, skipping summer',
    ],
    [
      'some-at-home',
      ['soup', 'stew'],
      'At least one thing at home, tagged soup or stew, skipping summer',
    ],
  ])('leads the summary with the pantry choice %s', (pantry, tags, said) => {
    expect(filtersPhrase(tags, ['summer'], 'any', pantry)).toBe(said)
  })

  it.each<[string, boolean, PantryFilter, boolean, string]>([
    [
      'to loosen the filters',
      false,
      'all-at-home',
      false,
      'That’s every recipe that matches. Loosen the filters or add recipes to fill the rest.',
    ],
    [
      'to loosen the filters, with tags',
      true,
      'some-at-home',
      false,
      'That’s every recipe that matches. Loosen the filters or add recipes to fill the rest.',
    ],
    [
      'just that, when the rest can be picked from other recipes',
      true,
      'all-at-home',
      true,
      'That’s every recipe that matches.',
    ],
  ])(
    'says %s once the picks run out',
    (_case, tagged, pantry, canPickRest, said) => {
      expect(ranOutPhrase(tagged, pantry, canPickRest)).toBe(said)
    },
  )
})

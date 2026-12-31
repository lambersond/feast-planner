import { filtersPhrase } from './phrases'
import type { PantryStrength } from '../types'

// The lines for how many match, and for running out, are pinned by the
// page's test
describe('components/plan-meals/utils/phrases', () => {
  it.each<[PantryStrength, string[], string]>([
    ['a-little', ['soup'], 'Pantry: a little, tagged soup, skipping summer'],
    [
      'some',
      ['soup', 'stew'],
      'Pantry: some, tagged soup or stew, skipping summer',
    ],
    ['a-lot', [], 'Pantry: a lot, skipping summer'],
    ['not-at-all', ['soup'], 'Tagged soup, skipping summer'],
  ])(
    'leads the summary with how much the pantry counts, %s',
    (pantry, tags, said) => {
      expect(filtersPhrase(tags, ['summer'], 'any', pantry)).toBe(said)
    },
  )
})

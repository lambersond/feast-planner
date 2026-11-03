import { changedPhrase } from './utils'

describe('components/recipe/recipe-library/utils', () => {
  it('says no recipes changed when someone else changed their labels first', () => {
    expect(changedPhrase(0)).toBe('No recipes changed.')
  })
})

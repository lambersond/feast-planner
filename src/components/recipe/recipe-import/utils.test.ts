import { importFailure } from './utils'

const LINK = 'https://soup.example.com/tomato'

describe('components/recipe/recipe-import/utils', () => {
  // The other answers are told apart in the RecipeImport component's tests
  describe('importFailure', () => {
    it('explains an answer without a message', () => {
      expect(importFailure(422, { error: 'HTTP_ERROR' }, LINK)).toEqual({
        message: "That link couldn't be imported.",
        browserLink: undefined,
      })
    })
  })
})

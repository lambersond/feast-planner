import { cameAtOnce, importFailure, isTextNotLink } from './utils'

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

  describe('cameAtOnce', () => {
    const PASTE = 'Ingredients:\n- 2 cups flour, sifted\n- 1 cup water'

    it.each([
      ['several lines into the blank box', '', PASTE, true],
      ['into a box of spaces', ' \n ', PASTE, true],
      ['into a box with text in it', 'Hi', PASTE, false],
      ['one line', '', 'Ingredients: 2 cups flour, sifted, 1 cup water', false],
      ['under 40 characters', '', 'Ingredients:\n- 2 cups flour', false],
    ])('reads %s: %s', (_, before, after, expected) => {
      expect(cameAtOnce(before, after)).toBe(expected)
    })
  })

  describe('isTextNotLink', () => {
    it.each([
      ['https://soup.example.com/tomato', false],
      ['Look at this Pin! https://pin.it/3xAmPle', false],
      ['two eggs and a cup of flour', false],
      [
        'Ingredients 2 cups flour 1 cup water Steps Mix them and knead the dough',
        true,
      ],
      [
        'Twelve words or more but with a link https://soup.example.com in the middle of it',
        false,
      ],
    ])('%s: %s', (value, expected) => {
      expect(isTextNotLink(value)).toBe(expected)
    })
  })
})

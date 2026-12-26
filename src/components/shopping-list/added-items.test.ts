import { withHeard } from './added-items'

describe('components/shopping-list/added-items', () => {
  describe('what dictation writes into the field', () => {
    it.each([
      ['', { final: ['milk'], interim: '' }, 'milk'],
      ['Milk', { final: ['eggs.'], interim: 'bread' }, 'Milk, eggs, bread'],
      // A comma typed at the end goes, as the next part has one of its own
      ['Milk, ', { final: [], interim: 'eggs' }, 'Milk, eggs'],
      ['', { final: ['milk next eggs'], interim: '' }, 'milk, eggs'],
      // Nothing heard yet, so what's written stays as it was
      ['Milk, ', { final: ['next'], interim: '' }, 'Milk, '],
    ])('writes %p and %o as %p', (written, heard, field) => {
      expect(withHeard(written, heard)).toBe(field)
    })
  })
})

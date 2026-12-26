import { afterSending, withHeard } from './added-items'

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

  describe('what the field has once an add is done', () => {
    it.each([
      // Nothing written since: only what stays of what was sent
      ['Milk, eggs', 'Milk, eggs', '', ''],
      ['Milk, eggs', 'Milk, eggs', 'eggs', 'eggs'],
      // Written since: after what stays, or on its own
      ['Milk, eggs, bread', 'Milk, eggs', 'eggs', 'eggs, bread'],
      ['Milk, bread', 'Milk', '', 'bread'],
      // What was sent was changed, so it all stays
      ['Oat milk', 'Milk', '', 'Oat milk'],
    ])(
      'has %p, after sending %p and keeping %p, as %p',
      (current, sent, kept, field) => {
        expect(afterSending(current, sent, kept)).toBe(field)
      },
    )
  })
})

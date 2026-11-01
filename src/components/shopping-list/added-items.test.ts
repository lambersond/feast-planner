import {
  afterSending,
  namesFromText,
  namesPastLimit,
  withHeard,
  withSpokenBreaks,
} from './added-items'
import { SHOPPING_ITEM_LIMITS } from '@/constants'

describe('components/shopping-list/added-items', () => {
  it('splits a list at commas, semicolons and new lines', () => {
    expect(
      namesFromText('Paper towels, bananas; oat milk\nrice\r\ntea'),
    ).toEqual(['Paper towels', 'bananas', 'oat milk', 'rice', 'tea'])
  })

  it('reads a list said aloud, without its "and" or full stop', () => {
    expect(namesFromText('Milk, eggs, and bread.')).toEqual([
      'Milk',
      'eggs',
      'bread',
    ])
    expect(namesFromText('Tea, or coffee!')).toEqual(['Tea', 'coffee'])
    expect(namesFromText('Salsa, & chips?')).toEqual(['Salsa', 'chips'])
    expect(namesFromText('Lemons, and')).toEqual(['Lemons'])
  })

  it.each([
    'Mac and cheese',
    'Half and half',
    'Salt and pepper',
    'Fish & chips',
  ])('keeps %p whole', name => {
    expect(namesFromText(name)).toEqual([name])
  })

  describe('words said between things', () => {
    it.each([
      ['milk next eggs', ['milk', 'eggs']],
      ['Add milk add eggs.', ['milk', 'eggs']],
      ['NEXT milk Next eggs', ['milk', 'eggs']],
      ['bread new item butter', ['bread', 'butter']],
      [
        'add item bread new item butter next item jam',
        ['bread', 'butter', 'jam'],
      ],
    ])('splits %p at them', (said, names) => {
      expect(namesFromText(said)).toEqual(names)
    })

    it('takes the longer ones as one', () => {
      // Not "add", then a thing called "item"
      expect(namesFromText('milk add item eggs')).toEqual(['milk', 'eggs'])
      expect(namesFromText('milk next  item eggs')).toEqual(['milk', 'eggs'])
    })

    it.each([
      ['Nextflix next tea', ['Nextflix', 'tea']],
      ['Additive-free milk add eggs', ['Additive-free milk', 'eggs']],
      ['Paddington marmalade next Ladder', ['Paddington marmalade', 'Ladder']],
      // Letters and numbers of any language are part of a word
      [
        'Ñnext next naddo next Nextø next add2',
        ['Ñnext', 'naddo', 'Nextø', 'add2'],
      ],
    ])('splits %p only at whole words', (said, names) => {
      expect(namesFromText(said)).toEqual(names)
    })

    it('splits with the punctuation phones add around them', () => {
      expect(namesFromText('Milk. Next. Eggs.')).toEqual(['Milk', 'Eggs'])
      expect(namesFromText('Milk, next, eggs')).toEqual(['Milk', 'eggs'])
      expect(namesFromText('Milk! Add? Eggs; next\nbread')).toEqual([
        'Milk',
        'Eggs',
        'bread',
      ])
    })

    it('makes nothing of one with nothing one side of it', () => {
      expect(namesFromText('next')).toEqual([])
      expect(namesFromText('add')).toEqual([])
      expect(namesFromText('Next item.')).toEqual([])
      expect(namesFromText('milk next')).toEqual(['milk'])
      expect(namesFromText('next next eggs')).toEqual(['eggs'])
    })

    it.each([
      'mac and cheese',
      'salt and pepper',
      'half and half',
      'peanut butter and jelly',
      'sweet and sour sauce',
      'cookies and cream',
    ])('doesn’t split %p at "and"', name => {
      expect(namesFromText(`${name} next tea`)).toEqual([name, 'tea'])
    })

    it('drops an "and" left after one, as after a comma', () => {
      expect(namesFromText('milk next and eggs')).toEqual(['milk', 'eggs'])
    })

    it('drops an "and" or "or" said before one, as in a list said aloud', () => {
      expect(namesFromText('add milk and add eggs')).toEqual(['milk', 'eggs'])
      expect(namesFromText('add milk and add eggs and add bread')).toEqual([
        'milk',
        'eggs',
        'bread',
      ])
      // As Safari writes it
      expect(namesFromText('Add milk and add eggs.')).toEqual(['milk', 'eggs'])
      expect(namesFromText('Add milk. And add eggs.')).toEqual(['milk', 'eggs'])
      expect(namesFromText('milk or next eggs')).toEqual(['milk', 'eggs'])
      expect(namesFromText('add milk & add eggs')).toEqual(['milk', 'eggs'])
      expect(withSpokenBreaks('add milk and add eggs and add bread')).toBe(
        'milk, eggs, bread',
      )
      // Only as a word of its own
      expect(namesFromText('Band next Thor next tea')).toEqual([
        'Band',
        'Thor',
        'tea',
      ])
    })

    it('takes each thing once, and as many as one add can', () => {
      const names = Array.from(
        { length: SHOPPING_ITEM_LIMITS.perAdd + 1 },
        (_, index) => `Thing ${index + 1}`,
      )
      const said = `Thing 1 next ${names.join(' next ')}`

      expect(namesFromText(said)).toEqual(
        names.slice(0, SHOPPING_ITEM_LIMITS.perAdd),
      )
      expect(namesPastLimit(said)).toEqual(
        names.slice(SHOPPING_ITEM_LIMITS.perAdd),
      )
    })

    it('are written as commas, ready to split', () => {
      expect(withSpokenBreaks('milk next eggs')).toBe('milk, eggs')
      expect(withSpokenBreaks('Milk. Next. Eggs.')).toBe('Milk, Eggs')
      expect(withSpokenBreaks('add item bread new item butter')).toBe(
        'bread, butter',
      )
      // Without a comma at the start or end, or two together
      expect(withSpokenBreaks('Next milk next')).toBe('milk')
      expect(withSpokenBreaks('milk, next, next eggs')).toBe('milk, eggs')
      expect(withSpokenBreaks('next')).toBe('')
      // What has none is as it was
      expect(withSpokenBreaks(' Mac and cheese, Nextflix. ')).toBe(
        ' Mac and cheese, Nextflix. ',
      )
    })
  })

  it('tidies the punctuation a thing starts with', () => {
    expect(namesFromText('milk, . Eggs; ! bread\n? tea')).toEqual([
      'milk',
      'Eggs',
      'bread',
      'tea',
    ])
  })

  it('tidies spaces, and drops what’s empty', () => {
    expect(
      namesFromText('  paper   towels ,, ; \n .  , dish  soap ...'),
    ).toEqual(['paper towels', 'dish soap'])
    expect(namesFromText(' , . ')).toEqual([])
  })

  it('takes each thing once, whatever its case', () => {
    expect(namesFromText('Milk, eggs, milk, EGGS., bread')).toEqual([
      'Milk',
      'eggs',
      'bread',
    ])
  })

  it('cuts each to the longest the list keeps', () => {
    const long = 'a'.repeat(SHOPPING_ITEM_LIMITS.length + 10)

    expect(namesFromText(long)).toEqual([
      'a'.repeat(SHOPPING_ITEM_LIMITS.length),
    ])
    // Without leaving half an emoji at the end
    const [cut] = namesFromText(
      `${'b'.repeat(SHOPPING_ITEM_LIMITS.length - 1)}🍌`,
    )
    expect(cut).toBe('b'.repeat(SHOPPING_ITEM_LIMITS.length - 1))
  })

  it('takes as many as one add can, leaving the rest for the next', () => {
    const names = Array.from(
      { length: SHOPPING_ITEM_LIMITS.perAdd + 2 },
      (_, index) => `Thing ${index + 1}`,
    )
    const text = names.join(', ')

    expect(namesFromText(text)).toEqual(
      names.slice(0, SHOPPING_ITEM_LIMITS.perAdd),
    )
    expect(namesPastLimit(text)).toEqual(
      names.slice(SHOPPING_ITEM_LIMITS.perAdd),
    )
    expect(namesPastLimit('Milk')).toEqual([])
  })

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

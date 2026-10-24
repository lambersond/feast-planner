import { namesFromText, namesPastLimit } from './added-items'
import { SHOPPING_ITEM_LIMITS } from '@/constants'

describe('utils/added-items', () => {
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
})

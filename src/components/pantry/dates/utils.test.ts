import { datesProblems } from './utils'

const STORED_ON = { storedOn: 'Pick the day it was stored, up to today.' }
const EXPIRES_ON = { expiresOn: 'Check the expiry date.' }

// Today is December 26, 2026
describe('components/pantry/dates/utils', () => {
  it.each([
    ['Stored on empty', { storedOn: '' }, STORED_ON],
    ['Stored on after today', { storedOn: '2026-12-27' }, STORED_ON],
    ['Stored on in 1999', { storedOn: '1999-12-31' }, STORED_ON],
    ['Stored on in a mistyped year', { storedOn: '20201-01-01' }, STORED_ON],
    ['Stored on today', { storedOn: '2026-12-26' }, {}],
    ['Expires on half typed', { expiryUnfinished: true }, EXPIRES_ON],
    ['Expires on in 1999', { expiresOn: '1999-12-31' }, EXPIRES_ON],
    ['Expires on in 2100', { expiresOn: '2100-01-01' }, EXPIRES_ON],
    ['Expires on in a mistyped year', { expiresOn: '20271-01-03' }, EXPIRES_ON],
    ['Expires on a good day', { expiresOn: '2027-01-03' }, {}],
    ['Expires on empty', { expiresOn: '' }, {}],
  ])('says what’s wrong with %s', (_, entered, problems) => {
    const dates = {
      storedOn: '2026-12-20',
      expiresOn: '',
      expiryUnfinished: false,
      ...entered,
    }

    expect(datesProblems(dates, '2026-12-26')).toEqual(problems)
  })
})

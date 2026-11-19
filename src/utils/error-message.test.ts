import { errorMessage, failureMessage } from './error-message'

const OFFLINE = 'You’re offline. Try again once you’re connected.'

afterEach(() => jest.restoreAllMocks())

describe('utils/error-message', () => {
  it.each([
    ['what the error says', new Error('That’s full.'), 'That’s full.'],
    ['the fallback for anything else', 'Oops', 'That couldn’t be saved.'],
    [
      'to try once connected when it couldn’t reach the network',
      new TypeError('Failed to fetch'),
      OFFLINE,
    ],
  ])('says %s', (_, error, said) => {
    expect(errorMessage(error, 'That couldn’t be saved.')).toBe(said)
  })

  it.each([
    ['its own words online', () => true, new Error('Oops'), 'Not saved.'],
    [
      'to try once connected when it couldn’t reach the network',
      () => true,
      new TypeError('Failed to fetch'),
      OFFLINE,
    ],
    [
      'to try once connected while the app knows it’s offline',
      () => false,
      new Error('Oops'),
      OFFLINE,
    ],
  ])(
    'says, of a failure with words of its own, %s',
    (_, online, error, said) => {
      jest.spyOn(navigator, 'onLine', 'get').mockImplementation(online)

      expect(failureMessage(error, 'Not saved.')).toBe(said)
    },
  )

  it('says to try once connected whatever went wrong while the app knows it’s offline', () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    expect(errorMessage(new Error('That couldn’t be saved.'), 'Oops')).toBe(
      OFFLINE,
    )
  })
})

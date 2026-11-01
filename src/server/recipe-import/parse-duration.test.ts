import { MAX_MINUTES, parseDuration } from './parse-duration'

describe('server/recipe-import/parse-duration', () => {
  it.each([
    ['PT30M', 30],
    ['PT1H30M', 90],
    ['PT90M', 90],
    ['P0DT1H20M', 80],
    ['PT1H30M0S', 90],
    ['PT1.5H', 90],
    ['P1D', 1440],
    ['PT24H0M', 1440],
    ['pt45m', 45],
  ])('reads the ISO 8601 duration %s', (value, minutes) => {
    expect(parseDuration(value)).toBe(minutes)
  })

  it.each([
    ['1 hour 30 mins', 90],
    ['45 minutes', 45],
    ['2 hrs', 120],
    ['20', 20],
  ])('reads the loose duration %s', (value, minutes) => {
    expect(parseDuration(value)).toBe(minutes)
  })

  it('accepts a number of minutes', () => {
    expect(parseDuration(25)).toBe(25)
  })

  it.each([undefined, '', 'PT0M', 'P', 'soon', {}, -5])(
    'returns undefined for %p',
    value => {
      expect(parseDuration(value)).toBeUndefined()
    },
  )

  it('caps durations at one week', () => {
    expect(parseDuration('P10D')).toBe(MAX_MINUTES)
  })
})

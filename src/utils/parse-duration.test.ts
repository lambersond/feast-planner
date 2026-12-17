import { MAX_MINUTES, parseDuration } from './parse-duration'

describe('utils/parse-duration', () => {
  it.each([
    ['PT30M', 30],
    ['PT1H30M', 90],
    ['PT90M', 90],
    ['P0DT1H20M', 80],
    ['PT1H30M0S', 90],
    ['PT1.5H', 90],
    ['P1D', 1440],
    ['PT24H0M', 1440],
    // Food Network writes every part, with years, months and fractional
    // seconds
    ['P0Y0M0DT0H20M0.000S', 20],
    ['P0Y0M0DT0H10M0.000S', 10],
    ['P0Y0M0DT1H30M0.000S', 90],
    ['P0Y0M1DT0H0M0.000S', 1440],
    ['P0Y0M0DT0H0M90.000S', 2],
    ['pt45m', 45],
  ])('reads the ISO 8601 duration %s', (value, minutes) => {
    expect(parseDuration(value)).toBe(minutes)
  })

  it.each([
    ['1 hour 30 mins', 90],
    ['45 minutes', 45],
    ['2 hrs', 120],
    ['20', 20],
    // Hours in fractions, as amounts are written
    ['1 1/2 hours', 90],
    ['1½ hours', 90],
    ['½ hour', 30],
    ['1.5 hours', 90],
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

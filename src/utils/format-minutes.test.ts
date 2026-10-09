import { formatMinutes, totalMinutes } from './format-minutes'

describe('utils/format-minutes', () => {
  it.each([
    [45, '45 min'],
    [60, '1 hr'],
    [90, '1 hr 30 min'],
    [1520, '25 hr 20 min'],
  ])('formats %d minutes as %p', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })

  it.each([0, undefined, -5])('is empty for %p', minutes => {
    expect(formatMinutes(minutes)).toBe('')
  })

  it('uses the total time, or adds prep and cook without one', () => {
    expect(totalMinutes({ prepTime: 10, cookTime: 30, totalTime: 60 })).toBe(60)
    expect(totalMinutes({ prepTime: 10, cookTime: 30, totalTime: 0 })).toBe(40)
  })
})

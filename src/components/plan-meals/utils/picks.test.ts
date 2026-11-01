import { plannerDays } from './picks'

const TODAY = '2026-10-10'

describe('components/plan-meals/utils/picks', () => {
  describe('plannerDays', () => {
    it.each([
      ['as far as a later first day', '2026-11-20', [], 42, '2026-11-20'],
      [
        'as far as the latest pick',
        TODAY,
        [{ date: '2026-12-01', slot: 'dinner' as const }],
        53,
        '2026-12-01',
      ],
    ])('reaches %s', (_, start, picks, count, last) => {
      const days = plannerDays(TODAY, start, picks)

      expect(days).toHaveLength(count)
      expect(days[0]).toBe(TODAY)
      expect(days.at(-1)).toBe(last)
    })
  })
})

import { renderHook } from '@testing-library/react'
import { useVisitorYear } from './use-visitor-year'

afterEach(() => jest.useRealTimers())

describe('components/site-footer/use-visitor-year', () => {
  it('is the year on the visitor’s clock, not the year the page was built', () => {
    // Just after midnight on New Year's Day, where the visitor is
    jest.useFakeTimers({ now: new Date(2031, 0, 1, 0, 5) })

    const { result } = renderHook(() => useVisitorYear())

    expect(result.current).toBe(2031)
  })
})

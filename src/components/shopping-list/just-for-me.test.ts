import { act, renderHook } from '@testing-library/react'
import { useJustForMe } from './just-for-me'

describe('components/shopping-list/just-for-me', () => {
  it('keeps the choice for the visit when storage is blocked', () => {
    for (const action of ['getItem', 'setItem'] as const) {
      jest.spyOn(Storage.prototype, action).mockImplementation(() => {
        throw new Error('Blocked')
      })
    }
    const { result } = renderHook(() => useJustForMe())
    expect(result.current[0]).toBe(false)

    act(() => result.current[1](true))

    expect(result.current[0]).toBe(true)
  })
})

import { act, renderHook } from '@testing-library/react'
import { markOffered, useOffered } from './put-away-offered'

afterEach(() => {
  jest.restoreAllMocks()
})

describe('components/shopping-list/put-away-offered', () => {
  it('keeps what was offered for the visit when storage is blocked', () => {
    for (const action of ['getItem', 'setItem'] as const) {
      jest.spyOn(Storage.prototype, action).mockImplementation(() => {
        throw new Error('Blocked')
      })
    }
    const { result } = renderHook(() => useOffered())
    expect(result.current.has('rice')).toBe(false)

    act(() => markOffered(['rice']))

    expect(result.current.has('rice')).toBe(true)
  })

  it('keeps what was offered for the visit when storage reads but turns down writes, as when it’s full', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    const { result } = renderHook(() => useOffered())

    act(() => markOffered(['beans']))

    expect(result.current.has('beans')).toBe(true)
  })
})

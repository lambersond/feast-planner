import { renderHook, waitFor } from '@testing-library/react'
import { useClaimDevice } from './use-claim-device'
import { claimDevice } from '@/utils/device-data'

jest.mock('@/utils/device-data', () => ({ claimDevice: jest.fn() }))

beforeEach(() => jest.mocked(claimDevice).mockResolvedValue())

describe('hooks/use-claim-device', () => {
  it('makes the device whoever signs in’s, as each signs in', () => {
    const { rerender } = renderHook(
      ({ userId }: { userId?: number }) => useClaimDevice(userId),
      { initialProps: {} as { userId?: number } },
    )
    expect(claimDevice).not.toHaveBeenCalled()

    rerender({ userId: 7 })
    rerender({ userId: 7 })
    rerender({ userId: 8 })

    expect(jest.mocked(claimDevice).mock.calls).toEqual([[7], [8]])
  })

  it('only logs it when what was saved can’t be cleared', async () => {
    const failed = new DOMException('Not allowed', 'SecurityError')
    jest.mocked(claimDevice).mockRejectedValue(failed)
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})

    renderHook(() => useClaimDevice(7))

    await waitFor(() =>
      expect(logged).toHaveBeenCalledWith(
        'What was saved on this device couldn’t be cleared',
        failed,
      ),
    )
    logged.mockRestore()
  })
})

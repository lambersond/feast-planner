import { renderHook } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { useSessionStatus } from './use-session-status'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))

afterEach(() => jest.restoreAllMocks())

describe('hooks/use-session-status', () => {
  it.each([
    ['signed in', 'authenticated', true, 'authenticated'],
    ['checking', 'loading', true, 'loading'],
    ['not signed in, online', 'unauthenticated', true, 'unauthenticated'],
    // As when the check couldn't reach the network: it's not known yet
    ['not signed in, offline', 'unauthenticated', false, 'loading'],
    ['signed in, offline', 'authenticated', false, 'authenticated'],
  ])('says the session’s %s', (_, status, online, said) => {
    jest.mocked(useSession).mockReturnValue({ status } as never)
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)

    const { result } = renderHook(() => useSessionStatus())

    expect(result.current).toBe(said)
  })
})

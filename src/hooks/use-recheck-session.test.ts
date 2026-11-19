import { act, renderHook, waitFor } from '@testing-library/react'
import { getSession, useSession } from 'next-auth/react'
import { useRecheckSession } from './use-recheck-session'
import { useSessionStatus } from './use-session-status'
import { reloadPage } from '@/utils/page-load'

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  getSession: jest.fn(),
}))
jest.mock('@/utils/page-load', () => ({ reloadPage: jest.fn() }))

// Whether the browser says it's online, as it changes
let online = true

function goes(state: 'online' | 'offline') {
  online = state === 'online'
  act(() => {
    globalThis.dispatchEvent(new Event(state))
  })
}

// What next-auth says of the session, as the page shows it
function startSignedIn() {
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  const page = renderHook(() => {
    useRecheckSession()
    return useSessionStatus()
  })
  // As next-auth's check, coming back to the app offline, finds no session
  const takenForSignedOut = () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: 'unauthenticated' } as never)
    page.rerender()
  }
  return { status: () => page.result.current, takenForSignedOut }
}

beforeEach(() => {
  online = true
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
})

afterEach(() => jest.restoreAllMocks())

describe('hooks/use-recheck-session', () => {
  it('checks who’s signed in again once back online, loading the app again still signed in, without sending them away', async () => {
    jest.mocked(getSession).mockResolvedValue({ user: { id: 7 } } as never)
    const page = startSignedIn()

    goes('offline')
    page.takenForSignedOut()
    goes('online')

    expect(page.status()).toBe('loading')
    await waitFor(() => expect(reloadPage).toHaveBeenCalledTimes(1))
    expect(getSession).toHaveBeenCalledWith({ broadcast: false })
    expect(page.status()).toBe('loading')
  })

  it('says they’re signed out once the check online says so', async () => {
    jest.mocked(getSession).mockResolvedValue(undefined as never)
    const page = startSignedIn()

    goes('offline')
    page.takenForSignedOut()
    goes('online')

    await waitFor(() => expect(page.status()).toBe('unauthenticated'))
    expect(reloadPage).not.toHaveBeenCalled()
  })
})

import { act, render, screen } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { OfflineBanner } from './offline-banner'
import { watchConnection } from '@/utils/connectivity-store'
import {
  afterSending,
  clearOutbox,
  keepChange,
} from '@/utils/shopping-list-outbox/outbox'
import { outboxStore } from '@/utils/shopping-list-outbox/storage'

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }))
jest.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 7 } } }),
}))

// Today at 3:42 PM, as a list saved before today shows its day too
const SAVED_AT = new Date(new Date().setHours(15, 42, 0, 0))

let online: boolean
let stopWatching: VoidFunction
// What the network answers the app's requests with
const network = jest.fn()

// A check made offline, by the person with the id `userId`
const check = (userId = 7) =>
  act(() =>
    keepChange({
      kind: 'check',
      scope: 'me',
      itemId: 1,
      checked: true,
      from: '2026-11-19',
      userId,
      at: Date.now(),
    }),
  )

function goOffline() {
  online = false
  act(() => {
    globalThis.dispatchEvent(new Event('offline'))
  })
}

beforeEach(async () => {
  online = true
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  jest.mocked(usePathname).mockReturnValue('/week')
  globalThis.fetch = network
  stopWatching = watchConnection()
  await clearOutbox()
})

afterEach(() => {
  stopWatching()
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('components/offline-banner', () => {
  it('says nothing online, taking no room, but is there to be read out', () => {
    render(<OfflineBanner />)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('says the app’s offline, and what it shows, as it goes offline', () => {
    render(<OfflineBanner />)

    goOffline()

    expect(screen.getByRole('status')).toHaveTextContent(
      'You’re offline. Showing what was saved on this device.',
    )
  })

  it('says when the shopping list shown was saved, on its page', async () => {
    jest.mocked(usePathname).mockReturnValue('/shopping-list')
    network.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Map([
        ['date', SAVED_AT.toUTCString()],
        ['x-feast-saved-copy', '1'],
      ]),
    })
    render(<OfflineBanner />)

    // The worker answers with the list it saved, as the network didn't
    await act(() => fetch('/api/shopping-list?from=2026-11-19&scope=me'))

    expect(screen.getByRole('status')).toHaveTextContent(
      /^You’re offline\. Showing your list as of 3:42\sPM\.$/,
    )
  })

  it('counts the person’s changes waiting to sync, and not anyone else’s', async () => {
    render(<OfflineBanner />)
    goOffline()

    await check()
    await check()
    await check(8)

    expect(screen.getByRole('status')).toHaveTextContent(
      'You’re offline. Showing what was saved on this device. 2 changes waiting to sync.',
    )
  })

  it('says the changes synced once they’re sent, for a few seconds', async () => {
    render(<OfflineBanner />)
    await check()
    jest.useFakeTimers()

    await outboxStore().clear()
    await act(() => afterSending({ sent: 1, dropped: 0 }))
    expect(screen.getByRole('status')).toHaveTextContent('All changes synced.')

    act(() => jest.advanceTimersByTime(5000))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('says, for longer, how many couldn’t be applied', async () => {
    render(<OfflineBanner />)
    await check()
    jest.useFakeTimers()

    await outboxStore().clear()
    await act(() => afterSending({ sent: 0, dropped: 1 }))
    act(() => jest.advanceTimersByTime(5000))

    expect(screen.getByRole('status')).toHaveTextContent(
      '1 change couldn’t be applied, as the list changed meanwhile.',
    )
    act(() => jest.advanceTimersByTime(5000))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})

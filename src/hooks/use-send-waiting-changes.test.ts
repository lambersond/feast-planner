import { act, renderHook } from '@testing-library/react'
import { useSendWaitingChanges } from './use-send-waiting-changes'
import { watchConnection } from '@/utils/connectivity-store'
import {
  afterSending,
  outboxView,
  refreshOutbox,
  sendFromHere,
} from '@/utils/shopping-list-outbox/outbox'

jest.mock('@/utils/shopping-list-outbox/outbox', () => ({
  afterSending: jest.fn(async () => {}),
  outboxView: jest.fn(() => ({ changes: [] })),
  refreshOutbox: jest.fn(async () => {}),
  sendFromHere: jest.fn(async () => {}),
}))

// The service worker's messages to the page
const worker = new EventTarget()
// What the network answers the app's requests with
const network = jest.fn(async () => ({ ok: true, status: 200 }))
let stopWatching: VoidFunction

const fire = (target: EventTarget, event: Event) =>
  act(() => {
    target.dispatchEvent(event)
  })

async function started(userId?: number) {
  const hook = renderHook(() => useSendWaitingChanges(userId))
  await act(async () => {})
  return hook
}

beforeEach(() => {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: worker,
  })
  globalThis.fetch = network as never
  stopWatching = watchConnection()
})

afterEach(() => {
  stopWatching()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('hooks/use-send-waiting-changes', () => {
  it('sends what’s waiting as the app starts, once it’s read it', async () => {
    await started(7)

    expect(refreshOutbox).toHaveBeenCalled()
    expect(sendFromHere).toHaveBeenCalledWith(7)
  })

  it('sends again as the browser says it’s online, and the app comes back into view', async () => {
    await started(7)
    jest.mocked(sendFromHere).mockClear()

    fire(globalThis, new Event('online'))
    fire(document, new Event('visibilitychange'))

    expect(sendFromHere).toHaveBeenCalledTimes(2)
  })

  it('sends after a request succeeds, while some are waiting', async () => {
    await started(7)
    jest.mocked(sendFromHere).mockClear()

    await act(() => fetch('/api/user'))
    expect(sendFromHere).not.toHaveBeenCalled()

    jest.mocked(outboxView).mockReturnValue({ changes: [{}] } as never)
    await act(() => fetch('/api/user'))
    expect(sendFromHere).toHaveBeenCalledWith(7)
  })

  it('tries again every 15 seconds while some are waiting and the browser says it’s online, as when only a request said it couldn’t reach the site', async () => {
    jest.mocked(outboxView).mockReturnValue({ changes: [] })
    jest.useFakeTimers()
    try {
      await started(7)
      jest.mocked(sendFromHere).mockClear()

      await act(async () => jest.advanceTimersByTime(15_000))
      expect(sendFromHere).not.toHaveBeenCalled()

      jest.mocked(outboxView).mockReturnValue({ changes: [{}] } as never)
      await act(async () => jest.advanceTimersByTime(15_000))
      expect(sendFromHere).toHaveBeenCalledWith(7)
    } finally {
      jest.useRealTimers()
    }
  })

  it('shows what the worker sent, as Background Sync had it', async () => {
    await started(7)

    const sent = { type: 'shopping-list-sent', sent: 2, dropped: 1 }
    fire(worker, new MessageEvent('message', { data: sent }))
    fire(worker, new MessageEvent('message', { data: { type: 'other' } }))

    expect(afterSending).toHaveBeenCalledTimes(1)
    expect(afterSending).toHaveBeenCalledWith(sent)
  })

  it('sends nothing while nobody’s signed in, nor once the app’s gone', async () => {
    const signedOut = await started()
    expect(sendFromHere).not.toHaveBeenCalled()
    signedOut.unmount()

    const { unmount } = await started(7)
    jest.mocked(sendFromHere).mockClear()
    unmount()
    fire(globalThis, new Event('online'))

    expect(sendFromHere).not.toHaveBeenCalled()
  })
})

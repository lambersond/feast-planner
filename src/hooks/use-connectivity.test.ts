import { act, renderHook } from '@testing-library/react'
import { useOffline, useSavedAt } from './use-connectivity'
import { watchConnection } from '@/utils/connectivity-store'

const SAVED_AT = 'Thu, 19 Nov 2026 15:42:00 GMT'

// Whether the browser says it's online, as it changes
let online = true
let stopWatching: VoidFunction
// What the network answers the app's requests with
const network = jest.fn()

function goes(state: 'online' | 'offline') {
  online = state === 'online'
  act(() => {
    globalThis.dispatchEvent(new Event(state))
  })
}

// An answer, as fetch gives one, with its headers
const answer = (headers: Record<string, string> = {}, status = 200) => ({
  ok: status < 400,
  status,
  headers: new Map(Object.entries(headers)),
})

// The app asking for `url`, answered or failing as `answers` says
async function asks(url: string, answers: () => Promise<unknown>) {
  network.mockImplementation(answers)
  await act(async () => {
    await globalThis.fetch(url).catch(() => {})
  })
}

const failing = () => Promise.reject(new TypeError('Failed to fetch'))

beforeEach(() => {
  online = true
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  globalThis.fetch = network
  stopWatching = watchConnection()
})

afterEach(() => {
  stopWatching()
  jest.restoreAllMocks()
})

describe('hooks/use-connectivity', () => {
  it('says the app’s offline when the browser goes offline, and online again when it comes back', () => {
    const { result } = renderHook(() => useOffline())
    expect(result.current).toBe(false)

    goes('offline')
    expect(result.current).toBe(true)

    goes('online')
    expect(result.current).toBe(false)
  })

  it('knows it’s offline from the start, as when the app opens without a connection', () => {
    online = false

    const { result } = renderHook(() => useOffline())

    expect(result.current).toBe(true)
  })

  it('says it’s offline once a request to the site fails, though the browser says it’s online, until one’s answered', async () => {
    const { result } = renderHook(() => useOffline())

    await asks('/api/shopping-list?scope=me', failing)
    expect(result.current).toBe(true)

    await asks('/api/user', async () => answer({}, 500))
    expect(result.current).toBe(false)
  })

  it('is online again once the browser says so after a request failed', async () => {
    const { result } = renderHook(() => useOffline())
    await asks('/api/user', failing)

    goes('online')

    expect(result.current).toBe(false)
  })

  it('takes no notice of another site that can’t be reached, or a request given up on', async () => {
    const { result } = renderHook(() => useOffline())

    await asks('https://push.example.com/send', failing)
    await asks('/api/user', () =>
      Promise.reject(new DOMException('Aborted', 'AbortError')),
    )

    expect(result.current).toBe(false)
  })

  it('says it’s offline, and when what shows was saved, when the worker answers with a copy saved before', async () => {
    const { result } = renderHook(() => ({
      offline: useOffline(),
      listSavedAt: useSavedAt('/api/shopping-list'),
    }))

    await asks('/api/shopping-list?scope=me', async () =>
      answer({ date: SAVED_AT, 'x-feast-saved-copy': '1' }),
    )
    expect(result.current).toEqual({
      offline: true,
      listSavedAt: Date.parse(SAVED_AT),
    })

    await asks('/api/shopping-list?scope=me', async () =>
      answer({ date: SAVED_AT }),
    )
    expect(result.current).toEqual({ offline: false, listSavedAt: undefined })
  })

  it('leaves the app’s requests as they were once it stops watching', () => {
    const sent = jest.fn()
    stopWatching()
    globalThis.fetch = sent
    stopWatching = watchConnection()

    stopWatching()

    expect(globalThis.fetch).toBe(sent)
  })
})

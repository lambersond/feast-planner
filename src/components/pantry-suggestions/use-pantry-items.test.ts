import { act, renderHook, waitFor } from '@testing-library/react'
import { usePantryItems } from './use-pantry-items'
import type { PantryItem } from '@/schemas/types'

// Monday, December 28, 2026
const TODAY = '2026-12-28'

const RICE: PantryItem = { id: 1, name: 'Rice', key: 'rice', seenOn: TODAY }

// How the API answers, as it changes
const answers = (ok: boolean) =>
  jest.mocked(globalThis.fetch).mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: () => Promise.resolve(ok ? { items: [RICE], scope: 'me' } : {}),
  } as Response)

// The browser saying it's online, or offline, as it changes
const goes = (now: 'online' | 'offline') =>
  act(() => {
    online = now === 'online'
    globalThis.dispatchEvent(new Event(now))
  })

// Stopping asking for it, or asking again, as by turning it off and on
type Ask = (rerender: (props: { enabled: boolean }) => void) => void

// Whether the browser says it's online
let online = true

beforeEach(() => {
  online = true
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  globalThis.fetch = jest.fn()
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('components/pantry-suggestions/use-pantry-items', () => {
  it.each<[string, Ask, Ask]>([
    [
      'turned back on',
      rerender => rerender({ enabled: false }),
      rerender => rerender({ enabled: true }),
    ],
    ['back online', () => goes('offline'), () => goes('online')],
  ])(
    'says it’s loading again once %s after failing',
    async (_case, stop, askAgain) => {
      answers(false)
      const { result, rerender } = renderHook(
        ({ enabled }) => usePantryItems(enabled, TODAY),
        { initialProps: { enabled: true } },
      )
      await waitFor(() => expect(result.current.status).toBe('error'))
      stop(rerender)

      answers(true)
      askAgain(rerender)

      expect(result.current.status).toBe('loading')
      await waitFor(() =>
        expect(result.current).toMatchObject({
          status: 'ready',
          items: [RICE],
        }),
      )
    },
  )
})

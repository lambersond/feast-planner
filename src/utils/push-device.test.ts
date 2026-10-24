import { waitFor } from '@testing-library/react'
import { forgetThisDevice, keyBytes, madeWithKey } from './push-device'

const ENDPOINT = 'https://push.example.com/send/abc'

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

let subscription: { endpoint: string; unsubscribe: jest.Mock } | undefined

// A browser with Feast Planner's service worker, subscribed or not
function fakeServiceWorker() {
  const registration = {
    pushManager: { getSubscription: jest.fn(async () => subscription) },
  }
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: jest.fn(async () => registration) },
  })
}

// A subscription made with this key, as the browser keeps it
const madeWith = (key: ArrayBuffer | null) =>
  ({ options: { applicationServerKey: key } }) as PushSubscription

beforeEach(() => {
  subscription = { endpoint: ENDPOINT, unsubscribe: jest.fn(async () => true) }
  fakeServiceWorker()
  globalThis.fetch = jest.fn(async () => reply(204))
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('utils/push-device', () => {
  describe('forgetThisDevice', () => {
    it('unsubscribes this browser and tells Feast Planner to forget it', async () => {
      await forgetThisDevice()

      expect(subscription?.unsubscribe).toHaveBeenCalled()
      expect(fetch).toHaveBeenCalledWith('/api/push/devices', {
        method: 'DELETE',
        credentials: 'include',
        // So it's sent even as signing out moves to another page
        keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ endpoint: ENDPOINT }),
      })
    })

    it('tells Feast Planner without waiting for the browser to unsubscribe', async () => {
      subscription?.unsubscribe.mockReturnValue(new Promise(() => {}))

      void forgetThisDevice()

      await waitFor(() => expect(fetch).toHaveBeenCalled())
    })

    it('does nothing for a browser that isn’t notified', async () => {
      subscription = undefined

      await forgetThisDevice()
      expect(fetch).not.toHaveBeenCalled()

      Reflect.deleteProperty(navigator, 'serviceWorker')
      await forgetThisDevice()
      expect(fetch).not.toHaveBeenCalled()
    })

    it('never throws, whatever fails', async () => {
      subscription?.unsubscribe.mockRejectedValue(new Error('Gone'))
      jest.mocked(fetch).mockRejectedValue(new TypeError('Offline'))
      await expect(forgetThisDevice()).resolves.toBeUndefined()
      expect(fetch).toHaveBeenCalled()

      jest.mocked(fetch).mockResolvedValue(reply(500))
      await expect(forgetThisDevice()).resolves.toBeUndefined()

      jest
        .mocked(navigator.serviceWorker.getRegistration)
        .mockRejectedValue(new Error('Not allowed'))
      await expect(forgetThisDevice()).resolves.toBeUndefined()
    })
  })

  describe('madeWithKey', () => {
    it('says whether a subscription was made with the key', () => {
      expect(madeWithKey(madeWith(keyBytes('AQID').buffer), 'AQID')).toBe(true)
      expect(madeWithKey(madeWith(keyBytes('AQIE').buffer), 'AQID')).toBe(false)
      expect(madeWithKey(madeWith(keyBytes('AQIDBA').buffer), 'AQID')).toBe(
        false,
      )
    })

    it('takes one that doesn’t say to be made with it', () => {
      // eslint-disable-next-line unicorn/no-null -- as browsers give one made without a key
      expect(madeWithKey(madeWith(null), 'AQID')).toBe(true)
    })
  })

  describe('keyBytes', () => {
    it('reads a URL-safe base64 key, without its padding', () => {
      // These three bytes are "+//+" in plain base64, and "-__-" URL-safe
      expect([...keyBytes('-__-')]).toEqual([251, 255, 254])
      expect([...keyBytes('AQID')]).toEqual([1, 2, 3])
      expect([...keyBytes('AQ')]).toEqual([1])
    })
  })
})
